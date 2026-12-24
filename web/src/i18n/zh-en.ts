/**
 * zh → en dictionary for the runtime translator (see translator.ts).
 *
 * Exact-match entries cover UI chrome (buttons, labels, headings, nav, table
 * columns, empty states, toasts). Long prose, mock/demo data and skill
 * descriptions are intentionally NOT translated — they pass through.
 *
 * Keys are the literal source strings. Add entries freely; generator is
 * `web/scripts/i18n-extract.mjs` (prints untranslated CJK source strings).
 */

export const ZH_EN: Record<string, string> = {
  // ── actions / buttons ────────────────────────────────────────────────
  "保存": "Save", "保存成功": "Saved", "已保存": "Saved", "保存并应用": "Save & apply",
  "取消": "Cancel", "确认": "Confirm", "确定": "OK", "提交": "Submit", "发送": "Send",
  "删除": "Delete", "移除": "Remove", "新增": "Add", "添加": "+ Add", "创建": "Create",
  "新建": "New", "编辑": "Edit", "复制": "Copy", "已复制": "Copied", "粘贴": "Paste",
  "刷新": "Refresh", "搜索": "Search", "重置": "Reset", "筛选": "Filter", "清空": "Clear",
  "导入": "Import", "导出": "Export", "下载": "Download", "上传": "Upload", "同步": "Sync",
  "应用": "Apply", "已应用": "Applied", "重命名": "Rename", "重试": "Retry", "开始": "Start",
  "停止": "Stop", "暂停": "Pause", "继续": "Resume", "运行": "Run", "关闭": "Close",
  "开启": "Enable", "开启后": "When enabled", "启用": "Enable", "禁用": "Disable",
  "取消全选": "Deselect all", "全选": "Select all", "展开": "Expand", "收起": "Collapse",
  "折叠": "Collapse", "显示": "Show", "隐藏": "Hide", "查看": "View", "详情": "Details",
  "查看详情": "View details", "展开全部": "Expand all", "加载更多": "Load more",
  "删除全部": "Delete all", "清空全部": "Clear all", "+ 新增": "+ Add", "- 删除": "- Remove",

  // ── state / status ───────────────────────────────────────────────────
  "已关闭": "Disabled", "已开启": "Enabled",
  "已确认": "Confirmed", "已修复": "Fixed", "已安装": "Installed", "已启用": "Enabled",
  "已停用": "Disabled", "已过期": "Expired", "已连接": "Connected", "未连接": "Disconnected",
  "已配置": "Configured", "未配置": "Not configured", "运行中": "Running", "等待中": "Pending",
  "已完成": "Completed", "失败": "Failed", "成功": "Success", "超时": "Timeout", "错误": "Error",
  "警告": "Warning", "提示": "Notice", "信息": "Info", "在线": "Online", "离线": "Offline",
  "成功！": "Success!", "操作成功": "Success", "操作失败": "Operation failed", "已取消": "Cancelled",
  "加载中…": "Loading…", "正在加载": "Loading", "正在加载…": "Loading…", "加载失败": "Failed to load",
  "暂无数据": "No data", "暂无": "None", "无": "None", "是": "Yes", "否": "No", "未找到": "Not found",
  "未授权": "Unauthorized", "未登录": "Not signed in", "无权限": "No permission",
  "请稍候": "Please wait", "正在处理…": "Processing…", "处理中": "Processing…",
  "正在思考…": "Thinking…", "停止生成": "Stop generating", "重新生成": "Regenerate",

  // ── fields / labels ──────────────────────────────────────────────────
  "名称": "Name", "描述": "Description", "类型": "Type", "状态": "Status", "操作": "Actions",
  "序号": "#", "标签": "Label", "备注": "Note", "说明": "Notes", "帮助": "Help", "文档": "Docs",
  "关于": "About", "版本": "Version", "详情内容": "Details", "标题": "Title", "内容": "Content",
  "地址": "Address", "端口": "Port", "域名": "Domain", "路径": "Path", "URL": "URL",
  "用户名": "Username", "密码": "Password", "口令": "Passphrase", "令牌": "Token", "密钥": "Key",
  "必填": "Required", "可选": "Optional", "留空": "Leave blank", "默认": "Default",
  "自动": "Auto", "手动": "Manual", "自动检测": "Auto-detect", "输入": "Input", "输出": "Output",
  "模型": "Model", "模型名称": "Model name", "模型配置": "Model config", "提供商": "Provider",
  "提供商类型": "Provider type", "上下文长度": "Context length", "最大输出": "Max output",
  "温度": "Temperature", "流式": "Streaming", "非流式": "Non-streaming", "工具调用": "Tool calling",
  "思考": "Thinking", "推理": "Reasoning", "图片": "Image", "音频": "Audio", "文件": "File",
  "深度思考": "Deep thinking", "联网搜索": "Web search", "浏览器": "Browser", "终端": "Terminal",
  "命令行": "Command line", "API 地址": "API address", "Base URL": "Base URL",
  "Base URL（可选）": "Base URL (optional)", "API Key": "API key", "API 密钥": "API key",
  "上下文": "Context", "摘要": "Summary", "全文": "Full text", "原始": "Original", "原文": "Original",
  "预览": "Preview", "详情页": "Detail page", "页码": "Page", "上一页": "Previous", "下一页": "Next",
  "每页": "Per page", "共": "Total", "条": "items", "个": "items", "项": "items",
  "创建时间": "Created at", "更新时间": "Updated at", "耗时": "Duration", "开始时间": "Start time",
  "结束时间": "End time", "操作员": "Operator", "严重等级": "Severity", "严重": "Critical",
  "高": "High", "中": "Medium", "低": "Low", "待处理": "Open", "误报": "False positive",

  // ── navigation ───────────────────────────────────────────────────────
  "首页": "Home", "工作台": "Workbench", "仪表盘": "Dashboard", "任务": "Tasks",
  "任务列表": "Tasks", "任务详情": "Task details", "任务名称": "Task name", "任务描述": "Task description",
  "任务类型": "Task type", "任务状态": "Task status", "创建任务": "Create task", "新建任务": "New task",
  "目标": "Target", "目标列表": "Targets", "添加目标": "Add target", "资产": "Assets",
  "发现": "Findings", "漏洞": "Vulnerabilities", "漏洞列表": "Findings", "报告": "Report",
  "报告内容": "Report content", "生成报告": "Generate report", "导出报告": "Export report",
  "证据": "Evidence", "时间线": "Timeline", "日志": "Logs", "记录": "Records", "历史": "History",
  "用量": "Usage", "统计": "Statistics", "监控": "Monitor", "流量": "Traffic", "抓包": "Traffic capture",
  "会话": "Sessions", "会话列表": "Sessions", "对话": "Chat", "对话列表": "Chats", "新对话": "New chat",
  "消息": "Messages", "工具": "Tools", "工具箱": "Toolbox", "工具集": "Tools", "技能": "Skills",
  "技能库": "Skill library", "插件": "Plugins", "代理": "Agents", "Agent 清单": "Agents",
  "Agent 管理": "Agent management", "主代理": "Main agent", "子代理": "Sub-agent",
  "系统设置": "System settings", "设置": "Settings", "配置": "Configuration", "配置项": "Config item",
  "参数": "Parameters", "服务": "Service", "服务器": "Server", "服务端": "Server-side",
  "范围": "Scope", "网段": "Subnet / CIDR", "文档链接": "Docs link", "关于与致谢": "About & credits",

  // ── auth ─────────────────────────────────────────────────────────────
  "登录": "Log in", "登录成功": "Signed in", "退出登录": "Sign out", "注销": "Sign out",
  "账户": "Account", "已有账号": "Already have an account", "创建账号": "Create account",
  "创建管理员": "Create admin", "初始设置": "Initial setup", "忘记密码": "Forgot password",
  "邮箱": "Email", "旧密码": "Current password", "新密码": "New password", "确认密码": "Confirm password",
  "重置密码": "Reset password", "登录/注册": "Login / Register", "注册": "Register",
  "注册成功": "Registered", "同意": "Agree", "不同意": "Disagree",

  // ── messaging / toasts ───────────────────────────────────────────────
  "网络错误": "Network error", "请求失败": "Request failed", "请求错误": "Request error",
  "连接失败": "Connection failed", "连接成功": "Connected", "服务器错误": "Server error",
  "未知错误": "Unknown error", "密码错误": "Wrong password", "密码不能为空": "Password cannot be blank",
  "两次密码不一致": "Passwords do not match", "格式错误": "Invalid format", "必填项": "Required field",
  "确定要删除吗？": "Delete this?", "此操作不可撤销": "This action cannot be undone",
  "操作确认": "Confirm action", "确定删除": "Confirm delete", "请重试": "Please retry",
  "请检查": "Please check", "请选择": "Please select", "请输入": "Please enter",
  "请输入名称": "Enter a name", "保存成功！": "Saved!", "已全部完成": "All done",
  "没有更多": "No more items", "已全部加载": "All items loaded", "已加载": "Loaded",
  "复制成功": "Copied", "复制失败": "Copy failed", "输入消息…": "Type a message…",
  "发送消息": "Send message", "清空当前会话": "Clear this session",

  // ── settings / LLM ───────────────────────────────────────────────────
  "添加模型": "Add model", "添加提供商": "Add provider", "连接测试": "Test connection",
  "测试连接": "Test connection", "API 调用": "API calls", "Token 用量": "Token usage",
  "LLM Token 用量": "LLM token usage", "默认模型": "Default model", "主模型": "Primary model",
  "快速模型": "Fast model", "推理模型": "Reasoning model", "视觉模型": "Vision model",
  "选择模型": "Select model", "未找到模型": "No models found", "刷新模型列表": "Refresh model list",
  "启用模型": "Enable model", "用户": "User", "重启": "Restart",
  "重置设置": "Reset settings", "导入配置": "Import config", "导出配置": "Export config",
  "已应用更改": "Changes applied", "重启后生效": "Takes effect after restart",
  "程序": "Program", "更新": "Update", "检查更新": "Check for updates", "立即更新": "Update now",
  "数据目录": "Data directory", "数据库": "Database", "数据备份": "Data backup",

  // ── misc UI ──────────────────────────────────────────────────────────
  "延迟": "Latency", "延迟（秒）": "Latency (s)", "失败率": "Failure rate", "成功率": "Success rate",
  "调用次数": "Calls", "总调用": "Total calls", "平均耗时": "Average duration", "最近调用": "Recent calls",
  "开始于": "Started at", "结束于": "Ended at", "剩余": "Remaining", "共 0 条": "0 items",
  "跳过": "Skip", "完成": "Done", "下一步": "Next", "上一步": "Back", "开始使用": "Get started",
  "了解并同意": "I understand and agree", "我已阅读并同意": "I have read and agree",
  "使用须知": "Usage notice", "免责声明": "Disclaimer", "开源协议": "Open-source license",
  "许可协议": "License", "致谢": "Credits", "联系": "Contact", "反馈": "Feedback",
  "仅供授权测试使用": "For authorized testing only",

  // ── document title / meta ────────────────────────────────────────────
  "ARTEX — 自主渗透测试控制台": "ARTEX — Autonomous Penetration Testing Console",
  "LLM 驱动的自主渗透测试系统控制台": "LLM-driven autonomous penetration testing console",
  "语言": "Language", "主题": "Theme", "布局": "Layout", "字体": "Font",
  "浅色": "Light", "深色": "Dark", "跟随系统": "System",
  "页面布局": "Page Layout", "侧边栏": "Sidebar", "内容布局": "Content layout",
  "主题预设": "Theme preset", "导航栏样式": "Navbar style", "侧边栏变体": "Sidebar variant",
  // ── auth: setup / login ────────────────────────────────────────────
  "初始化密码": "Initialize password",
  "无法确认初始化状态": "Unable to verify initialization status",
  "后端或数据库暂时不可用。为避免覆盖实例上已有的密码，初始化入口已临时关闭——请恢复服务后重试。": "The backend or database is temporarily unavailable. To avoid overwriting an existing password, setup has been closed — restore the service and try again.",
  "首次使用 ARTEX，请为账户设置一个登录密码（至少 8 位）": "Welcome to ARTEX — set a login password for your account (at least 8 characters)",
  "至少 8 位": "At least 8 characters", "再次输入密码": "Re-enter password",
  "保存中...": "Saving...", "设置密码并登录": "Set password & sign in",
  "无法连接到后端服务": "Unable to connect to the backend service",
  "两次输入的密码不一致": "Passwords do not match",
  "密码长度至少 8 位": "Password must be at least 8 characters",
  "初始化失败": "Initialization failed",
  "正在检查登录状态…": "Checking sign-in status…",
  "欢迎回来，请输入密码以继续使用 ARTEX": "Welcome back — enter your password to continue to ARTEX",
  "《使用须知》": "Terms of Use",
  "ARTEX 使用须知与免责声明": "ARTEX Terms of Use & Disclaimer",
  "请先阅读并同意《使用须知》": "Please read and agree to the Terms of Use first",
  "用户名或密码错误": "Incorrect username or password",
  "登录中...": "Signing in...", "本声明": "this statement",
  "您已浏览全部条款": "You have reviewed all terms",
  "请将条款滚动至底部后再确认": "Scroll to the bottom of the terms before confirming",
};
