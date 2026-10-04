# Bangumi scripts
A repo hosting all my Bangumi scripts (JavaScript) for backup.


## 已发布组件


### [[组件] 现实人物收藏高亮](https://bgm.tv/group/topic/444709)


组件页：[https://bgm.tv/dev/app/2973](https://bgm.tv/dev/app/2973)，感谢Sai老板过审

现实人物收藏高亮，实现与[喂shi警告！staff黑名单+高亮](https://bgm.tv/dev/app/644)类似的高亮效果~~是不是应该改名为收藏警告！staff 白名单+高亮~~，同时加装角色声优高亮

v2.0.0：更新按钮样式；使用API；新增每日自动更新

使用方法：进入条目页面每日自动更新，或进入收藏的人物页面点击左上角「同步收藏的现实人物」强制更新
![](https://p.sda1.dev/29/159a9c1ba0cee65baaed2e9e721c51c5/Untitled.png)

效果
![](https://p.sda1.dev/29/9b5534b8144feb485bbe042ff008a33f/效果.png)

由于我根本不会写全靠AI，有什么问题我将狠狠拷打AI


### [[组件] 更好的人物近况](https://bgm.tv/group/topic/445640)


组件页：[https://bgm.tv/dev/app/5256](https://bgm.tv/dev/app/5256)，感谢 Sai 老板光速过审

更好的人物近况页面，提供类型筛选功能~~名字来源最近沉迷的泰拉瑞亚模组~~

v1.1.0：适配关灯模式；翻页保持类型选择

使用方法：进入 人物 - 关注人物更新[https://bgm.tv/mono/update](https://bgm.tv/mono/update) - 类型筛选

效果
![](https://p.sda1.dev/29/6160cc0e02b936f4b1c942fec4d3f814/image.png)

依旧全都不会写，Powered by AI


### [[组件] 作品页、目录页隐藏/只看已收藏条目](https://bgm.tv/group/topic/446851)


组件页：[https://bgm.tv/dev/app/5309](https://bgm.tv/dev/app/5309)

类似[条目列表页隐藏已收藏条目](https://bgm.tv/dev/app/2346)，在作品页添加按钮隐藏/只看已收藏条目，再次点击恢复。

v2.0.0：适配目录页

以[全年代日本动画佳作榜 中日英三网站综合资深评分[1-1000]](https://bgm.tv/index/44847)为例
![](https://p.sda1.dev/30/46250b0c5ed6d2692869fa9946e3ba06/image.png)
隐藏收藏
![](https://p.sda1.dev/30/2175070e1b3ec30323f6f9ad31191197/image.png)
只看收藏
![](https://p.sda1.dev/30/bbd44f69da61e4073823b2d48296af18/image.png)

v1.0.0：

效果：以[CloverWorks](https://bgm.tv/person/32356/works)为例
![](https://p.sda1.dev/29/6cb31c163a1fdcebb1dde33fade44f3e/image.png)
隐藏收藏
![](https://p.sda1.dev/29/c8b1c97f79b62025773d094b83f6c4d3/image.png)
只看收藏
![](https://p.sda1.dev/29/f8dcd6bd2ca401a4428914d496043d9a/image.png)

依然Powered by AI


### [[组件] 单集未看过时隐藏讨论](https://bgm.tv/group/topic/448034)


组件页：[https://bgm.tv/dev/app/5358](https://bgm.tv/dev/app/5358)

单集未看过时隐藏全部单集讨论（单集评论）以防剧透，可以安心阅读单集简介和制作人员，提供按钮切换显示。根据点格子进度判断，不支持跳着点格子的情况。

效果：
打开单集讨论时进行判断
![](https://p.sda1.dev/30/dfe121bc00c50a086c53b00a6327c751/image.png)
未看过时隐藏全部单集讨论
![](https://p.sda1.dev/30/0edace92a2beb88470b9a4ab412f5462/image.png)
点击显示讨论，再次点击隐藏
![](https://p.sda1.dev/30/0286b558cd4237e9cf50d80962a09099/image.png)

Powered by AI


### [[组件] 更好的声优演出角色选择器](https://bgm.tv/group/topic/448035)


组件页：[https://bgm.tv/dev/app/5359](https://bgm.tv/dev/app/5359)

更好的声优演出角色选择器，支持同时选择类型和角色，并根据类型更新角色计数。

效果：
![](https://p.sda1.dev/30/58255ff73f858006b67620bd6763d79a/image.png)

Powered by AI


## 未发布组件


### [条目页隐藏已收藏条目（改）](https://bgm.tv/dev/app/2346)


统一按钮格式


### [喂shi警告！staff黑名单+高亮（改）](https://bgm.tv/dev/app/644)


更好的高亮且覆盖所有制作人员及声优区域，Powered by AI


### [职位置顶（改）](https://bgm.tv/dev/app/4941)


更适合个人体质的精选职位


### [详情页一键复制中日文标题（改）](https://bgm.tv/dev/app/4113)


适配人物和角色页面，删除罗马音，适配新隐私页


### [显示/一键删除单向好友（改）](https://bgm.tv/dev/app/1942)


返回单向好友，移除删除功能


### [重置人物作品过滤器布局（改）](https://bgm.tv/dev/app/3741)


适配新版DOM


### [首页格子按下集日期排序（改）](https://bgm.tv/dev/app/6152)


按时区显示


### [条目页的收藏状态（改）](https://bgm.tv/dev/app/4575)


bug修复，防止503 error，选择收藏盒


## 未发布油猴脚本


### PRTS to Bangumi Wiki


提取PRTS人物详情为Bangumi Wiki格式，并下载Elite0立绘


### NetEase Music to Bangumi Wiki


提取网易云音乐专辑信息为Bangumi Wiki格式，并下载专辑封面


### mikuorz年度动画总结


在个人主页添加生成mikuorz年度动画总结的按钮

