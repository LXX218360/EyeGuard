@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo.
echo   正在启动用眼健康实时监测系统本地服务...
echo.

set "PY="
python -c "import sys" >nul 2>nul && set "PY=python"
if not defined PY (
  py -c "import sys" >nul 2>nul && set "PY=py"
)

if defined PY (
  %PY% "tools\serve.py"
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "tools\serve.ps1"
)

rem 启动顺序说明
rem 先找 python，再找 py 启动器；两者都没有时退回 PowerShell 版本。
rem 两条路径跑的是同一套静态服务，端口从 8765 起逐个试。
rem 最多试 20 个，全部被占用就提示关闭 8765-8784 的程序。
rem 路径没有写死，学校机房和家里的电脑装法不一样，写死时未安装 Python 的机器会闪退。

echo.
echo   服务已停止。若浏览器提示无法访问，请确认没有关闭本窗口。
pause
