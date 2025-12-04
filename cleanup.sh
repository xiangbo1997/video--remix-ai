#!/bin/bash

echo "🧹 清理项目目录"
echo "===================="
echo ""

# 创建归档目录
mkdir -p .archive/docs
mkdir -p .archive/scripts

echo "📦 归档旧文档..."

# 归档bug修复记录（保留最新的）
mv BUG_FIXES.md .archive/docs/ 2>/dev/null
mv CORS_FIX.md .archive/docs/ 2>/dev/null
mv CORS_FIXED.md .archive/docs/ 2>/dev/null
mv DATA_FIX.md .archive/docs/ 2>/dev/null
mv SUBMIT_BUTTON_FIX.md .archive/docs/ 2>/dev/null
mv UPLOAD_ERROR_FIX.md .archive/docs/ 2>/dev/null
mv UPLOAD_FIX.md .archive/docs/ 2>/dev/null
mv UPLOAD_FIXED.md .archive/docs/ 2>/dev/null
mv MOCK_PREVIEW_DOWNLOAD.md .archive/docs/ 2>/dev/null
mv REAL_VIDEO_PROCESSING.md .archive/docs/ 2>/dev/null
mv UI_IMPROVEMENTS.md .archive/docs/ 2>/dev/null

# 归档重复的测试文档
mv TEST_CHECKLIST.md .archive/docs/ 2>/dev/null
mv TEST_RESULTS.md .archive/docs/ 2>/dev/null
mv CURRENT_TEST_STATUS.md .archive/docs/ 2>/dev/null
mv TESTING_COMPLETE.md .archive/docs/ 2>/dev/null
mv PLAYWRIGHT_TESTS.md .archive/docs/ 2>/dev/null
mv API_TEST_REPORT.md .archive/docs/ 2>/dev/null

# 归档重复的指南文档
mv COMPLETE_FEATURES.md .archive/docs/ 2>/dev/null
mv DEVELOPMENT_COMPLETE.md .archive/docs/ 2>/dev/null
mv OPTIMIZATION_COMPLETE.md .archive/docs/ 2>/dev/null
mv TOMORROW_START_GUIDE.md .archive/docs/ 2>/dev/null
mv START_HERE.md .archive/docs/ 2>/dev/null
mv INSTALL_MONGODB.md .archive/docs/ 2>/dev/null
mv PROXY_SETUP.md .archive/docs/ 2>/dev/null

# 归档临时测试脚本
mv test-register.sh .archive/scripts/ 2>/dev/null
mv quick-test.sh .archive/scripts/ 2>/dev/null
mv simple-test.sh .archive/scripts/ 2>/dev/null
mv check-test-status.sh .archive/scripts/ 2>/dev/null
mv watch-test.sh .archive/scripts/ 2>/dev/null

echo "✅ 归档完成"
echo ""
echo "📋 保留的核心文档:"
echo "  - README.md (项目说明)"
echo "  - 01-06开头的设计文档 (需求/设计)"
echo "  - AI_MODEL_MANAGEMENT_GUIDE.md (AI模型管理)"
echo "  - DEPLOYMENT_GUIDE.md (部署指南)"
echo "  - QUICK_START.md (快速开始)"
echo "  - TESTING_GUIDE.md (测试指南)"
echo "  - TEST_WITH_FEEDBACK.md (测试反馈)"
echo "  - QUICK_TEST_GUIDE.md (快速测试)"
echo "  - TEST_SUMMARY.md (测试总结)"
echo "  - FINAL_IMPLEMENTATION_SUMMARY.md (实现总结)"
echo "  - REQUIREMENTS_COMPARISON.md (需求对比)"
echo ""
echo "🔧 保留的测试脚本:"
echo "  - run-playwright.sh (推荐使用)"
echo "  - test-with-feedback.sh (带反馈)"
echo "  - run-tests.sh (备用)"
echo ""
echo "📦 已归档到 .archive/ 目录"
echo "   如需查看历史记录，可以在 .archive/ 中找到"
echo ""
echo "✨ 清理完成！"
