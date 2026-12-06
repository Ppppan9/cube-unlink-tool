@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未找到 Node.js，请先安装 Node 后再运行。
  pause
  exit /b 1
)
if not exist node_modules (
  echo 正在安装依赖，请稍候...
  call npm install
  if errorlevel 1 (
    echo npm install 失败
    pause
    exit /b 1
  )
)
echo 启动开发服务器 http://localhost:5173
call npm run dev
