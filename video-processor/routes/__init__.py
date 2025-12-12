# 路由模块
from .video_routes import router as video_router
from .task_routes import router as task_router

# 导出路由供 main.py 使用
video_routes = type('VideoRoutes', (), {'router': video_router})()
task_routes = type('TaskRoutes', (), {'router': task_router})()

__all__ = ["video_routes", "task_routes"]
