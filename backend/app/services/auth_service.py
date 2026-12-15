"""用户注册与登录业务逻辑。"""

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timezone

from app.infra.repositories import UserRepository, InviteCodeRepository
from app.core.auth import generate_access_token
from app.models.identity import UserRole

# Plane 自动创建的临时账号所带的单位名称；这类账号只通过 Plane 使用，没有可用的密码。
AUTO_CREATED_ORGANIZATION = "Plane 自动创建"
# 新密码的最小长度。
MIN_PASSWORD_LENGTH = 6


def _hash_password(password: str) -> str:
    """PBKDF2-SHA256 密码哈希。

    Args:
        password: 明文密码。

    Returns:
        格式：pbkdf2_sha256$260000${salt.hex()}${{hash.hex()}}。
    """
    iterations = 260_000
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt.hex()}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    """验证密码是否匹配。

    同时支持旧版纯 SHA256 格式的兼容验证。
    """
    if "$" not in stored_hash:
        return hmac.compare_digest(
            hashlib.sha256(password.encode()).hexdigest(),
            stored_hash,
        )
    try:
        algo, iterations_str, salt_hex, hash_hex = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, int(iterations_str))
        return hmac.compare_digest(dk, expected)
    except (ValueError, TypeError):
        return False


def is_auto_created(user: dict) -> bool:
    """判断用户是否为 Plane 自动创建的临时账号。

    Args:
        user: 用户文档。

    Returns:
        是 Plane 临时账号返回 True。
    """
    return user.get("organization") == AUTO_CREATED_ORGANIZATION


def _validate_password(password: str) -> None:
    """校验新密码是否合规。

    Args:
        password: 明文密码。

    Raises:
        ValueError: 密码长度不足。
    """
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"密码长度不能少于 {MIN_PASSWORD_LENGTH} 位")


def reset_password(user: dict, password: str) -> None:
    """管理员重置指定用户的密码。

    Args:
        user: 被重置的用户文档。
        password: 新的明文密码。

    Raises:
        ValueError: 目标为管理员或 Plane 临时账号，或密码不合规。
    """
    if user["role"] == "admin":
        raise ValueError("不允许重置管理员密码")
    if is_auto_created(user):
        raise ValueError("Plane 自动创建的账号通过 Plane 使用，不支持重置密码")
    _validate_password(password)
    UserRepository.update_password(user["user_id"], _hash_password(password))


def change_password(user: dict, old_password: str, new_password: str) -> None:
    """用户修改自己的密码，需验证原密码。

    Args:
        user: 当前登录的用户文档。
        old_password: 原密码。
        new_password: 新的明文密码。

    Raises:
        ValueError: 原密码错误、账号不支持修改，或新密码不合规。
    """
    if not _verify_password(old_password, user["password_hash"]):
        raise ValueError("原密码错误")
    if is_auto_created(user):
        raise ValueError("Plane 自动创建的账号通过 Plane 使用，不支持修改密码")
    _validate_password(new_password)
    if old_password == new_password:
        raise ValueError("新密码不能与原密码相同")
    UserRepository.update_password(user["user_id"], _hash_password(new_password))


def register(invite_code: str, username: str, password: str,
             organization: str = "") -> dict:
    """用户注册 — 邀请码验证 + 创建用户。

    Args:
        invite_code: 邀请码。
        username: 用户名。
        password: 明文密码。
        organization: 单位名称。

    Returns:
        包含 token 和用户信息的字典。
    """
    invite = InviteCodeRepository.find_by_code(invite_code)
    if not invite:
        raise ValueError("邀请码无效")
    if invite["status"] != "active":
        raise ValueError("邀请码已失效")
    if invite["expires_at"].replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise ValueError("邀请码已过期")
    if invite["used_count"] >= invite["max_uses"]:
        raise ValueError("邀请码已用完")

    existing = UserRepository.find_by_username(username)
    if existing:
        raise ValueError("用户名已存在")

    updated = InviteCodeRepository.atomic_consume(invite["invite_id"])
    if updated is None:
        raise ValueError("邀请码已被使用或已过期")

    try:
        password_hash = _hash_password(password)
        user = UserRepository.create(
            username=username,
            password_hash=password_hash,
            role=invite["role"],
            organization=organization,
            created_by=invite["created_by"],
        )
    except Exception:
        InviteCodeRepository.rollback_usage(invite["invite_id"])
        raise

    UserRepository.update_login_time(user.user_id)
    token = generate_access_token(
        user.user_id,
        user.username,
        user.role,
        user.organization,
    )
    return {
        "token": token,
        "user": {
            "user_id": user.user_id,
            "username": user.username,
            "role": user.role,
            "organization": user.organization,
        },
    }


def login(username: str, password: str) -> dict:
    """用户登录。

    Args:
        username: 用户名。
        password: 明文密码。

    Returns:
        包含 token 和用户信息的字典。

    Raises:
        ValueError: 用户名或密码错误，或用户已被禁用。
    """
    user = UserRepository.find_by_username(username)
    if not user:
        raise ValueError("用户名或密码错误")
    if user["status"] != "active":
        raise ValueError("用户已被禁用")
    if not _verify_password(password, user["password_hash"]):
        raise ValueError("用户名或密码错误")
    UserRepository.update_login_time(user["user_id"])
    token = generate_access_token(
        user["user_id"],
        user["username"],
        user["role"],
        user.get("organization", ""),
    )
    return {
        "token": token,
        "user": {
            "user_id": user["user_id"],
            "username": user["username"],
            "role": user["role"],
            "organization": user.get("organization", ""),
        },
    }
