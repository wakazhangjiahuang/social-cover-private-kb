# A–H 平台与入口路由

每次任务先识别 `platform_mode`、`surface`、`asset_type`，再加载对应适配器。平台名不能替代展示入口。

| 模式 | surface 枚举 | 用户当前任务 |
|---|---|---|
| A | `recommendation_feed`、`search_result`、`profile`、`share_preview`、`video_cover`、`video_first_frame` | 发现/搜索/观看短视频 |
| B | `recommendation_feed`、`friend_share`、`profile`、`video_cover`、`live_preview` | 社交分享/信任/观看 |
| C | `recommendation_feed`、`search_result`、`note_first_image`、`video_cover`、`product_note` | 搜索解题/种草/收藏/比较 |
| D | `listing_card`、`search_result`、`item_cover`、`service_cover` | 买家识别商品服务/比较/咨询 |
| E | `product_listing`、`product_main_image`、`gallery_image`、`sku_image`、`detail_hero` | 商品识别/选购/规格决策 |
| F | `mall_listing`、`mall_search`、`product_card`、`product_main_image`、`main_video` | 商品卡发现/搜索/购买 |
| G | `live_preview`、`live_room_cover`、`live_scene`、`product_explainer_card` | 预约/进入/看直播讲解 |
| H | `live_preview`、`live_room_cover`、`shop_live_event`、`product_explainer_card` | 店铺直播发现/预约/进入 |

必填字段：`platform_mode`、`surface`、`task_mode`、`audience_role`、`primary_task`、`primary_expression_family`、`evidence_refs`、`copy`、`visual_proof`、`promise_map`、`rights_status`、`eligibility_status`、`qa_status`。

未知平台或入口规格标记 `PLATFORM_SPEC_PENDING`；不得把一个入口的比例、遮挡或 CTA 规则推断为整个平台通用。
