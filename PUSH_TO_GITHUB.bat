@echo off
cd /d "%~dp0"
echo === Push 1800s Surgery 20-Server Cloud Render to GitHub ===
echo Create an EMPTY repo at https://github.com/new first (do NOT add README).
echo.
set /p REPO_URL=Paste your GitHub repo URL (e.g. https://github.com/user/surgery-render.git): 
if "%REPO_URL%"=="" exit /b 1
git remote remove origin 2>nul
git remote add origin "%REPO_URL%"
git branch -M main
git push -u origin main
echo.
echo DONE! Open your repo's Actions tab on GitHub to watch all 20 cloud servers render!
pause
