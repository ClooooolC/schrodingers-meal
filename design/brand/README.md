# 品牌素材

`avatar-source.png` 是用户最终确认并附上的原图，SHA-256：`AD205142AAE225EC5B3272103979504FAA26FACE08C25B354740920A1873ACCA`。保留原图的猫咪、文字、公式、饭盒和配色，不使用此前试改的偷看版本。

执行 `npm run assets` 从原图导出：

| 文件 | 用途 | 尺寸 |
| --- | --- | --- |
| `design/brand/wechat-avatar.png` | 微信公众平台后台上传头像 | 512 × 512 |
| `miniprogram/assets/brand-icon.png` | 顶部品牌图标和网页 favicon | 128 × 128 |
| `miniprogram/assets/fanfan.jpg` | 开饭啦首页形象 | 640 × 640 |
| `miniprogram/assets/share-card.jpg` | 好友分享卡片 | 500 × 400 |

导出仅缩放、压缩及为分享图留边，保留完整构图，不重新生成画面。设计原图和后台头像位于 `miniprogramRoot` 之外，不占用小程序代码包。公众平台账号头像需由管理员在后台上传，不能通过代码发布自动替换。
