# 路由模块
from .ai_routes import router as ai_router

# 导出路由供 main.py 使用
ai_routes = type('AIRoutes', (), {'router': ai_router})()

__all__ = ["ai_routes"]
