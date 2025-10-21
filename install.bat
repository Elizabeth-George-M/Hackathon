@echo off
echo Installing Microsoft Teams Meeting Room Booking Bot...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed. Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js is installed.
echo.

REM Install dependencies
echo Installing dependencies...
npm install

if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies.
    pause
    exit /b 1
)

echo.
echo Dependencies installed successfully!
echo.

REM Create data directory
if not exist "data" mkdir data
echo Data directory created.

REM Check if .env file exists
if not exist ".env" (
    echo.
    echo WARNING: .env file not found.
    echo Please copy env.example to .env and configure your settings:
    echo   copy env.example .env
    echo.
    echo Then edit .env with your Microsoft Bot credentials.
) else (
    echo .env file found.
)

echo.
echo Installation complete!
echo.
echo Next steps:
echo 1. Configure your .env file with Microsoft Bot credentials
echo 2. Run: npm start
echo 3. Configure your Microsoft Teams bot endpoint
echo.
echo For detailed instructions, see README.md
echo.
pause
