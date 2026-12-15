"""用户与邀请码数据仓储层。"""

import secrets
from datetime import UTC, datetime
from typing import Optional

from pymongo import ReturnDocument
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError

from app.infra.mongo import (
    get_users_collection,
    get_invite_codes_collection,
    get_feedbacks_collection,
)
from app.models.identity import UserRecord, InviteCodeRecord, UserRole, UserStatus
from app.models.feedback import OWN_FEEDBACK_PLATFORMS, FeedbackRecord, FeedbackStatus


def _gen_id(prefix: str) -> str:
    """生成带前缀的随机 ID。"""
    return f"{prefix}_{secrets.token_hex(6)}"


class UserRepository:
    """用户数据访问层（MongoDB users 集合）。"""

    @staticmethod
    def get_collection() -> Collection:
        return get_users_collection()

    @staticmethod
    def find_by_username(username: str) -> Optional[dict]:
        return UserRepository.get_collection().find_one({"username": username})

    @staticmethod
    def find_by_user_id(user_id: str) -> Optional[dict]:
        return UserRepository.get_collection().find_one({"user_id": user_id})

    @staticmethod
    def create(username: str, password_hash: str, role: UserRole,
               organization: str, created_by: Optional[str]) -> UserRecord:
        doc = {
            "user_id": _gen_id("u"),
            "username": username,
            "password_hash": password_hash,
            "role": role,
            "status": "active",
            "organization": organization,
            "created_at": datetime.now(UTC),
            "updated_at": datetime.now(UTC),
            "last_login_at": None,
            "created_by": created_by,
        }
        try:
            UserRepository.get_collection().insert_one(doc)
        except DuplicateKeyError:
            raise ValueError("用户名已存在")
        return UserRecord(**doc)

    @staticmethod
    def update_login_time(user_id: str) -> None:
        now = datetime.now(UTC)
        UserRepository.get_collection().update_one(
            {"user_id": user_id},
            {"$set": {"last_login_at": now, "updated_at": now}},
        )

    @staticmethod
    def update_status(user_id: str, status: UserStatus) -> None:
        UserRepository.get_collection().update_one(
            {"user_id": user_id},
            {"$set": {"status": status, "updated_at": datetime.now(UTC)}},
        )

    @staticmethod
    def update_password(user_id: str, password_hash: str) -> int:
        """更新指定用户的密码哈希。

        Args:
            user_id: 用户唯一 ID。
            password_hash: 新的密码哈希。

        Returns:
            匹配到的文档数量（0 表示用户不存在）。
        """
        result = UserRepository.get_collection().update_one(
            {"user_id": user_id},
            {"$set": {"password_hash": password_hash, "updated_at": datetime.now(UTC)}},
        )
        return result.matched_count

    @staticmethod
    def list_all() -> list[dict]:
        return list(UserRepository.get_collection().find().sort("created_at", -1))


class InviteCodeRepository:
    """邀请码数据访问层（MongoDB invite_codes 集合）。"""

    @staticmethod
    def get_collection() -> Collection:
        return get_invite_codes_collection()

    @staticmethod
    def find_by_code(invite_code: str) -> Optional[dict]:
        return InviteCodeRepository.get_collection().find_one({"invite_code": invite_code})

    @staticmethod
    def create(role: UserRole, max_uses: int, expires_at: datetime,
               created_by: str) -> InviteCodeRecord:
        doc = {
            "invite_id": _gen_id("invite"),
            "invite_code": secrets.token_urlsafe(16),
            "role": role,
            "status": "active",
            "expires_at": expires_at,
            "max_uses": max_uses,
            "used_count": 0,
            "created_by": created_by,
            "created_at": datetime.now(UTC),
            "updated_at": datetime.now(UTC),
        }
        try:
            InviteCodeRepository.get_collection().insert_one(doc)
        except DuplicateKeyError:
            raise ValueError("邀请码冲突，请重试")
        return InviteCodeRecord(**doc)

    @staticmethod
    def atomic_consume(invite_id: str) -> Optional[dict]:
        """原子消费邀请码（used_count + 1），返回更新后的文档或 None。

        通过在 filter 中内联校验状态、过期时间和次数上限，
        确保并发场景下不会超发。
        """
        now = datetime.now(UTC)
        return InviteCodeRepository.get_collection().find_one_and_update(
            {
                "invite_id": invite_id,
                "status": "active",
                "expires_at": {"$gt": now},
                "$expr": {"$lt": ["$used_count", "$max_uses"]},
            },
            {"$inc": {"used_count": 1}, "$set": {"updated_at": now}},
            return_document=ReturnDocument.AFTER,
        )

    @staticmethod
    def rollback_usage(invite_id: str) -> None:
        """回滚计数器（注册失败时调用）。"""
        InviteCodeRepository.get_collection().update_one(
            {"invite_id": invite_id, "used_count": {"$gt": 0}},
            {"$inc": {"used_count": -1}},
        )

    @staticmethod
    def disable(invite_id: str) -> int:
        """禁用邀请码，返回匹配的文档数（0 或 1）。"""
        result = InviteCodeRepository.get_collection().update_one(
            {"invite_id": invite_id},
            {"$set": {"status": "disabled", "updated_at": datetime.now(UTC)}},
        )
        return result.matched_count

    @staticmethod
    def enable(invite_id: str) -> int:
        """重新启用邀请码，返回匹配的文档数（0 或 1）。"""
        result = InviteCodeRepository.get_collection().update_one(
            {"invite_id": invite_id, "status": "disabled"},
            {"$set": {"status": "active", "updated_at": datetime.now(UTC)}},
        )
        return result.matched_count

    @staticmethod
    def delete(invite_id: str) -> int:
        """删除邀请码，返回匹配的文档数（0 或 1）。"""
        result = InviteCodeRepository.get_collection().delete_one(
            {"invite_id": invite_id},
        )
        return result.deleted_count

    @staticmethod
    def list_all() -> list[dict]:
        return list(InviteCodeRepository.get_collection().find().sort("created_at", -1))


class FeedbackRepository:
    """用户反馈数据访问层（MongoDB feedbacks 集合）。"""

    @staticmethod
    def _own_platform_query() -> dict:
        """构造仅包含 AI4MS 自有子平台的查询条件。"""
        return {"platform": {"$in": sorted(OWN_FEEDBACK_PLATFORMS)}}

    @staticmethod
    def get_collection() -> Collection:
        return get_feedbacks_collection()

    @staticmethod
    def create(platform: str, feedback_type: str, content: str,
               user_id: str, username: str, organization: str) -> FeedbackRecord:
        """新建一条反馈记录，提交人信息取提交时刻快照。"""
        now = datetime.now(UTC)
        doc = {
            "feedback_id": _gen_id("fb"),
            "platform": platform,
            "feedback_type": feedback_type,
            "content": content,
            "user_id": user_id,
            "username": username,
            "organization": organization,
            "status": "open",
            "created_at": now,
            "updated_at": now,
        }
        FeedbackRepository.get_collection().insert_one(doc)
        return FeedbackRecord(**doc)

    @staticmethod
    def list_all() -> list[dict]:
        return list(
            FeedbackRepository.get_collection()
            .find(FeedbackRepository._own_platform_query())
            .sort("created_at", -1)
        )

    @staticmethod
    def find_by_feedback_id(feedback_id: str) -> Optional[dict]:
        return FeedbackRepository.get_collection().find_one(
            {**FeedbackRepository._own_platform_query(), "feedback_id": feedback_id}
        )

    @staticmethod
    def update_status(feedback_id: str, status: FeedbackStatus, history: dict) -> int:
        """在同一 Mongo 更新中写入状态和处置历史。

        Args:
            feedback_id: 自有反馈 ID。
            status: 新的四态处理状态。
            history: 包含操作者、前后状态、说明和时间的审计条目。

        Returns:
            匹配的文档数（0 或 1）。
        """
        result = FeedbackRepository.get_collection().update_one(
            {**FeedbackRepository._own_platform_query(), "feedback_id": feedback_id},
            {
                "$set": {"status": status, "updated_at": datetime.now(UTC)},
                "$push": {"history": history},
            },
        )
        return result.matched_count

    @staticmethod
    def delete(feedback_id: str) -> int:
        """删除反馈，返回删除的文档数（0 或 1）。"""
        result = FeedbackRepository.get_collection().delete_one(
            {**FeedbackRepository._own_platform_query(), "feedback_id": feedback_id},
        )
        return result.deleted_count
