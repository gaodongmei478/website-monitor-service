# 🌐 Website Monitor Service

网站宕机监控服务，宕机时自动发送邮件/短信提醒。

## 💰 盈利模式

| 方式 | 收入 | 说明 |
|------|------|------|
| 免费版 | $0 | 3个网站，5分钟检查一次 |
| Pro版 | $9/月 | 20个网站，1分钟检查 |
| 企业版 | $49/月 | 无限网站，30秒检查 |

**10个客户 = $90-490/月被动收入！**

## ✨ 功能

- 🔍 自动监控网站状态（每5分钟）
- 📧 宕机时邮件提醒
- 📱 可选短信提醒（Twilio）
- 📊 24小时在线率统计
- 🔔 恢复时通知
- 💻 简单 REST API

## 🚀 快速开始

### 1. 安装

```bash
npm install
```

### 2. 配置

```bash
cp .env.example .env
# 编辑 .env
```

需要：
- Gmail 账号（用于发邮件提醒）
- 可选：Twilio（用于短信）

### 3. 运行

```bash
npm start
```

## 📋 API 使用

### 注册账号

```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"email": "your@email.com"}'
```

返回：
```json
{
  "apiKey": "wm_xxxxxxxx...",
  "message": "Save this API key!"
}
```

### 添加监控

```bash
curl -X POST http://localhost:3000/monitors \
  -H "x-api-key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Website",
    "url": "https://example.com",
    "interval": 5
  }'
```

### 查看监控列表

```bash
curl http://localhost:3000/monitors \
  -H "x-api-key: your_api_key"
```

### 查看统计

```bash
curl http://localhost:3000/monitors/1/stats?hours=24 \
  -H "x-api-key: your_api_key"
```

## 💵 销售策略

### 目标客户
- 网站站长
- 电商店主
- SaaS 创始人
- 博客作者

### 定价
```
免费版: 3个网站，5分钟检查
Pro版: $9/月，20个网站，1分钟检查
企业版: $49/月，无限网站，30秒检查
```

### 推广渠道
1. **Twitter/X**: 发推文展示监控仪表盘
2. **Reddit**: r/webdev, r/saas
3. **IndieHackers**: 分享被动收入故事
4. **微信群**: 站长群、创业群

### 营销文案
```
🚨 你的网站宕机了你知道吗？

每年网站宕机造成的损失：
• 电商：平均 $5,600/小时
• SaaS：用户流失，口碑下降
• 博客：SEO排名下降

解决方案：
✅ 24小时自动监控
✅ 宕机秒级邮件提醒
✅ 99.9%在线率保证

免费开始：3个网站永久免费
升级：$9/月监控20个网站

👉 立即注册：[你的链接]
```

## 📁 文件结构

```
website_monitor/
├── server.js          # API 服务器
├── database.js        # SQLite 数据库
├── monitor.js         # 监控逻辑
├── package.json       # 依赖
├── .env.example       # 配置模板
└── README.md          # 说明文档
```

## 🚀 部署

### Render（免费）
1. 上传代码到 GitHub
2. 连接 Render
3. 设置环境变量
4. 部署完成！

### Railway（免费）
```bash
railway login
railway init
railway up
```

## ⚠️ 注意

1. 需要稳定的网络连接
2. 邮件提醒需要 Gmail App 密码
3. 建议用免费版测试后再升级

## 🆘 支持

有问题请联系：your-email@example.com

---

Created by LILI - AI Automation Suite
