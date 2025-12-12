"""
AI 服务工厂
根据提供商名称创建对应的 AI 服务实例
"""
from typing import Optional, Dict, Any
from loguru import logger

from models.schemas import AIProvider
from .base_ai_service import BaseAIService
from .openai_service import OpenAIService
from .claude_service import ClaudeService
from .ollama_service import OllamaService
from .deepseek_service import DeepSeekService
from .qwen_service import QwenService


class AIServiceFactory:
    """AI 服务工厂"""

    _services: Dict[str, type] = {
        "openai": OpenAIService,
        "claude": ClaudeService,
        "ollama": OllamaService,
        "deepseek": DeepSeekService,
        "qwen": QwenService,
    }

    @classmethod
    def get_service(
        cls,
        provider: str,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None
    ) -> BaseAIService:
        """
        获取 AI 服务实例

        Args:
            provider: AI 提供商名称
            api_key: API Key
            base_url: API Base URL
            model: 模型名称

        Returns:
            AI 服务实例
        """
        provider_lower = provider.lower()

        if provider_lower not in cls._services:
            raise ValueError(f"Unknown AI provider: {provider}")

        service_class = cls._services[provider_lower]
        return service_class(api_key=api_key, base_url=base_url, model=model)

    @classmethod
    def get_available_providers(cls) -> list:
        """获取所有支持的提供商"""
        return list(cls._services.keys())

    @classmethod
    async def check_availability(
        cls,
        provider: str,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None
    ) -> bool:
        """
        检查指定提供商是否可用

        Args:
            provider: AI 提供商名称
            api_key: API Key
            base_url: API Base URL

        Returns:
            是否可用
        """
        try:
            service = cls.get_service(provider, api_key, base_url)
            return await service.is_available()
        except Exception as e:
            logger.error(f"Failed to check availability for {provider}: {e}")
            return False

    @classmethod
    async def get_first_available(
        cls,
        providers: list = None,
        configs: Dict[str, Dict[str, Any]] = None
    ) -> Optional[BaseAIService]:
        """
        获取第一个可用的 AI 服务

        Args:
            providers: 按优先级排序的提供商列表
            configs: 各提供商的配置

        Returns:
            可用的 AI 服务实例，如果都不可用则返回 None
        """
        providers = providers or ["claude", "openai", "ollama", "deepseek", "qwen"]
        configs = configs or {}

        for provider in providers:
            try:
                config = configs.get(provider, {})
                service = cls.get_service(
                    provider,
                    api_key=config.get("api_key"),
                    base_url=config.get("base_url"),
                    model=config.get("model")
                )

                if await service.is_available():
                    logger.info(f"Using AI provider: {provider}")
                    return service

            except Exception as e:
                logger.warning(f"Provider {provider} not available: {e}")
                continue

        logger.error("No AI provider available")
        return None


# 创建全局实例
ai_factory = AIServiceFactory()
