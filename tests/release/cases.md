| 编号 | 级别 | 业务场景 | 角色 | 前置条件 | 操作 | 预期 | 自动化锚点 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ORD-01 | P0 | 普通服务从下单到完工 | 客户、调度员、企业主、员工 | 服务未税价 100 AED，供应商报价 70 AED | 预约付款，按报价派单，企业接单分配员工，员工出发、到达并提交完工凭证 | 客户支付 105 AED，供应商结算快照为 70 AED，订单与履约进度一致，完工自动结案并触发通知 | api:ReleaseOrderJourneyTest#customerBooksAndPaysThenSupplierAssignsStaffAndCompletesVisit supplier:release_staff_journey |
| ORD-02 | P0 | 阻止提前派单和越权履约 | 调度员、企业主、员工 | 普通订单从待付款进入已确认状态 | 尝试未付款派单、未接单出发、分给外部员工，再由未获派工的同企业员工出发 | 每次违规操作均被拒绝，只有获派员工可继续履约 | api:ReleaseOrderJourneyTest#customerBooksAndPaysThenSupplierAssignsStaffAndCompletesVisit |
| ORD-03 | P0 | 到达与完工凭证 | 员工、企业主 | 员工已获派订单 | 缺图或使用无效图片标记到达，随后带图到达，分别尝试无凭证和有效凭证完工 | 不合格提交不推进进度，合格凭证保留在履约记录，完成后不能重新派工 | api:SupplierStaffEvidenceTest api:ReleaseOrderJourneyTest#customerBooksAndPaysThenSupplierAssignsStaffAndCompletesVisit |
| ORD-04 | P0 | 客户订单归属 | 客户 | 两个客户各有订单 | 查询他人订单，或组合不匹配的订单号与编号，再查询本人订单 | 越权和不匹配请求在加载详情前被拒绝，不改变已读状态，本人可查 | api:OrderOwnedDetailLookupTest |
| ORD-05 | P1 | 订单列表与历史记录 | 客户 | 普通订单、套餐和旧版无类型订单混合返回 | 分别读取分页响应、旧数组响应并按订单类型筛选 | 旧订单不丢失，套餐里各项服务的完成、进行中和剩余次数分别展示 | web:order-list-page |
| ORD-06 | P1 | 无法安排服务标记 | 平台运营 | 已付款普通订单尚未被接单 | 有权限的运营确认标记再撤销，尝试对已接单和套餐订单标记 | 列表、详情同步，留存操作记录，订单状态不变，不合资格的订单不能标记 | web:admin-orders-status api:OrderOwnedDetailLookupTest |
| ORD-07 | P1 | 改期和地址变更 | 平台运营、供应商 | 已派单订单存在预约时间和地址 | 修改预约时段，再单独修改地址 | 履约记录同步更新，供应商收到相应变更通知，单改地址不改变时间 | api:OrderAdminSupplierRescheduleNotificationTest |
| ORD-08 | P1 | 运营查看完工凭证 | 平台运营 | 订单分别有分区凭证、旧版照片或新版平铺媒体 | 打开凭证详情并查看图片和视频 | 分区不混淆，历史照片可查，平铺媒体去重且视频可播放 | web:admin-completion-evidence |
| ORD-09 | P1 | 服务评价提交 | 客户 | 已进入评价弹窗 | 尝试未选星级提交，选择星级和标签后连续提交，再模拟失败 | 必须选择星级，允许只用标签反馈，处理中不能重复提交，失败保留草稿 | client:order_review_dialog |
| ORD-10 | P0 | 平台改派及原员工权限回收 | 运营、原员工、新供应商 | 套餐有已完工和待履约记录 | 整单更换供应商，原员工再次查看和操作，客户再预约 | 已完工记录保留，原员工不可再操作转出的任务，新预约沿用新供应商 | api:PackageOrderWholeSupplierAssignmentTest web:admin-orders-status |
| ORD-11 | P0 | 供应商能力不符时拒绝派单 | 调度员 | 供应商缺少一项服务的可履约报价 | 先尝试派发组合套餐，再模拟派单规则校验失败 | 未通过校验时不产生部分派单或错误的结算记录 | api:PackageOrderWholeSupplierAssignmentTest#supplierUnavailableForASecondServiceFailsBeforeAnyAssignmentIsChanged api:OrderFulfillableAssignApplicationTest#assignStopsWhenStrategyFails |
| ORD-12 | P0 | 拒单及平台重新分配 | 企业主、平台运营 | 首次上门已派出且尚未接单 | 拒绝并查看平台待办，再重新派单，另测已接单后拒绝 | 拒绝解除绑定，仅平台收到拒单待办，重新派单清理对应待办，已接单不能再拒绝 | api:PackageDispatchSupplierTest#rejectRemovesTheBindingBeforeAccept api:PackageDispatchSupplierTest#acceptedSupplierCannotReject api:OrderAttentionApplicationTest |
| ORD-13 | P0 | 推荐派单的适用范围 | 运营 | 已付款套餐有一次或多次开放上门，另有普通服务单 | 打开推荐派单，检查单次选择、改派请求和弹窗打开后结案 | 套餐整单分配一家供应商，普通服务可指定上门，结案后禁止提交 | "web:admin-orders-status#套餐推荐派单只允许整单改派，不能指定某一次上门" "web:admin-orders-status#普通订单按上门派单，结案后不能从旧弹窗改派" api:PackageOrderWholeSupplierAssignmentTest |
| CAT-01 | P0 | 规格组合的上下架状态 | 客户、商品运营 | 同一服务有多个规格组合和停用项 | 停用一个组合，从客户端切换规格 | 停用项不可选，联动选择落到存在的组合，未明确停用的规格保持可用 | web:sku-availability web:sku-price-table |
| CAT-02 | P0 | 预约时段容量和有效期 | 客户 | 套餐包含多个服务，部分时段容量已满 | 查询共同可约时段，分别选择有效期末日和过期日期 | 任一服务已满即关闭该时段，末日可约，过期不可约 | api:AvailableTimeSelectionTest client:booking_availability |
| CAT-03 | P1 | 切换规格时旧响应迟到 | 客户 | 请求报价或时段后立即切换服务或规格 | 让旧请求在新选择生效后返回，尝试用旧时段提交 | 旧报价和时段不能覆盖新选择，失效组合不能进入结算 | client:service_flow |
| CAT-04 | P1 | 服务地址选点 | 客户 | 地图位置服务可用或未配置，用户先后搜索两个地点 | 在境内外选点，等待旧搜索返回，重新定位并补充门牌 | 限制服务区域，保留精确坐标，旧结果不能覆盖已选地址，地图不可用时仍可手填 | client:address_map_flow |
| CRT-01 | P0 | 混合购物车精确结算 | 客户 | 购物车同时有套餐和普通服务 | 选择其中部分项目结算，再改变勾选范围 | 只提交已核对的项目，不同选择不共享同一笔进行中的支付 | client:cart_consumer_parity |
| CRT-02 | P0 | 购物车未预约套餐拦截 | 客户 | 购物车有未安排首约的套餐 | 整车提交，再尝试恢复已付款的旧购物车条目 | 未约首访时整批不创建订单或支付，已付条目移出待付购物车 | api:CartPaymentRecoveryTest client:cart_consumer_parity |
| PAY-01 | P0 | 支付回调重放 | 支付系统 | 普通订单已绑定 Stripe 支付意图 | 对同一支付意图重复投递同一成功事件 | 首次更新支付流水并确认预约，重复事件被忽略，待付购物车清理和付款通知只执行一次 | api:ReleaseOrderJourneyTest#customerBooksAndPaysThenSupplierAssignsStaffAndCompletesVisit |
| PAY-02 | P0 | 支付中断后重试 | 客户、支付系统 | 已有关联的 Stripe 支付意图 | 分别恢复已成功、已取消、金额不匹配和批量付款的意图 | 成功付款不重扣，已取消的可用稳定重试标识重建，金额不符和共享批次不得按单重付 | api:StripeOrderPaymentProviderTest client:payment_runtime |
| PAY-03 | P0 | Tabby 开关和扣款核验 | 客户、支付系统 | 分别模拟开启与关闭分期支付 | 关闭时返回旧收银页，开启时模拟未扣款、部分扣款和已核验全额扣款 | 关闭时拦截旧链接且不发起新付款，开启时须核验全额扣款，跳转本身不代表成功 | api:TabbyCheckoutApplicationTest web:tabby-checkout web:package-direct-checkout web:package-direct-checkout-h5 client:tabby_checkout |
| PAY-04 | P1 | 保存、授权和删除银行卡 | 客户 | 有旧卡并准备添加新卡 | 不授权直接保存，确认后重试，再取消授权或确认删卡 | 新卡须明确同意并核验，取消不写入，删卡需确认并重载实际卡列表 | web:saved-payment-methods client:payment_runtime client:account_payment_methods |
| PAY-05 | P1 | 初次付款和加购收据 | 客户、平台运营 | 原始支付和加购支付均存在 | 核对后台付款明细，预览或发送收据 | 初付和加购分列，收据涵盖已付记录，多份文件名不冲突 | api:OrderAdminDetailPaymentsTest api:PaymentReceiptPlanTest client:order_addons |
| PAY-06 | P0 | 生产环境禁用模拟付款 | 平台运营 | 生产环境标识已启用 | 尝试用测试入口确认主单和加购付款 | 两类模拟付款均被拒绝 | api:PaymentMarkPaidTest api:OrderAddonPaymentApplicationTest |
| ADD-01 | P0 | 服务中加购资格 | 客户、员工 | 已付款普通订单到达预约时间 | 分别在未到达、已到达服务中、完工和取消后查询加购 | 到达服务中仍可加购，未到达且已到预约时间、完工或取消时关闭加购 | api:OrderAddonEligibilityTest client:order_addons |
| ADD-02 | P0 | 加购支付和改价 | 客户 | 订单有可购买的附加服务 | 选择数量并核对税费，模拟价格变化或未核验的支付信息 | 逐项计算税费，变价要求重新确认，未核验金额不得打开支付页 | client:order_addons |
| ADD-03 | P0 | 非法加购和重复到账 | 客户、支付系统 | 未付订单、套餐及已支付附加项 | 尝试越范围加购并重放附加项成功处理 | 不接受未付款或未绑定服务的加购，套餐不开放入口，重复成功不重复计入 | api:OrderAddonPaymentApplicationTest |
| REF-01 | P0 | 取消前预览退款 | 客户 | 订单可以退款且有手续费 | 在管理页打开取消确认框，另一次在退款报价返回前切换订单 | 显示退款额和手续费，预览不提交退款，旧响应不能重开弹窗 | web:package-followup-booking |
| REF-02 | P0 | 普通单和促销单退款资格 | 客户、平台运营 | 分别有用券、活动和普通订单 | 查询退款资格并尝试退款 | 用券和活动订单受退款限制，符合条件的普通单仍可退款 | api:PromotionalOrderRefundTest |
| REF-03 | P0 | 部分退款和超额拦截 | 平台财务 | 存在可退余额 | 不填金额、填写部分金额、填写超过余额的金额 | 默认退剩余金额，较小金额按部分退款处理，超额请求被拒绝 | api:AdminRefundAmountTest |
| REF-04 | P0 | 退款按原支付拆分 | 平台财务、支付系统 | 主单和附加项分次付款 | 申请全退、部分退，再模拟附加项支付标识缺失 | 全退款分摊到原交易，部分退款优先主单，不因缺少附加项标识而超退主单 | api:StripeRefundPlanTest |
| REF-05 | P0 | 加购退款异常恢复 | 支付系统 | 加购退款提交结果不确定 | 以原标识重试，随后接收成功和重复事件 | 仅退目标附加项，可通过回调恢复结果，重复回调不使状态退回处理中 | api:OrderAddonRefundApplicationTest |
| PKG-01 | P0 | 多服务套餐购买至结案 | 客户、平台运营、供应商 | 两次 100 AED 服务和一次 50 AED 服务，八折，税率 5% | 选规格、填写首约、支付、派单，同一团队完成同一时段两项服务，再完成剩余服务 | 含税实付 210 AED，同一预约进度同步，首访后仍为已确认，履约完毕才结案并通知 | api:ReleasePackageJourneyTest#buyDispatchCompleteRescheduleRestoreAndFinishRemainingService |
| PKG-02 | P0 | 套餐改期和运营提前取消 | 平台运营、供应商、客户 | 首访已完成，第二次已接单且离上门足够早 | 改期后由运营连续两次取消，再预约替代上门 | 改期需重新接单，重复取消只返一次额度，替代预约沿用原服务和锁定地址 | api:ReleasePackageJourneyTest#buyDispatchCompleteRescheduleRestoreAndFinishRemainingService |
| PKG-03 | P0 | 客户取消套餐上门 | 客户 | 已预约第二次上门，分别购买两次和三次套餐 | 先保留预约，再确认取消，尝试继续预约 | 保留不提交，取消只作用于目标上门且不返次数，三次套餐可预约第三次，耗尽后不可再约 | api:ReleasePackageJourneyTest#customerCancellationForfeitsCreditsAndFurtherBookingsAreRejected client:order_addons web:package-followup-booking |
| PKG-04 | P0 | 套餐首约与付款前校验 | 客户 | 套餐要求预约首访，包含多项服务 | 首约信息不全时发起单笔和批量支付，补齐后重试 | 缺少首约时不调用支付服务，各服务按已购规格纳入首约且不重复 | api:PaymentApplicationFirstVisitTest web:package-first-booking "client:package_confirmation_parity#cart package saves a common first visit before any payment" |
| PKG-05 | P0 | 续约时段交集 | 客户 | 套餐中有多种服务和已用完的服务 | 选择日期，再模拟一项查询失败、响应格式错误和无共同空档 | 仅查剩余服务，携带订单和套餐标识，只允许共同可用时段，失败时不可提交并可重试 | web:package-followup-booking client:booking_availability |
| PKG-06 | P0 | 前次未结束时限制续约 | 客户、员工 | 三次套餐的第一次已完成 | 预约第二次，未完成时尝试再约，完成后预约第三次 | 进行中不允许继续预约，第二次完成后开放第三次，最后一次预约后隐藏入口 | web:package-followup-booking web:package-visit-progress api:ReleasePackageJourneyTest#buyDispatchCompleteRescheduleRestoreAndFinishRemainingService "client:package_confirmation_parity#flat package detail stops the next visit until this one is finished" "client:package_confirmation_parity#nested package detail stops the next visit until this one is finished" |
| PKG-07 | P1 | 预约时间边界与拒单 | 客户、供应商 | 首次和后续上门使用不同预约条件 | 检查两小时边界、后续预约提前 21 小时边界及拒单资格 | 边界判断按预约规则执行，后续上门不能按首次上门拒单 | api:PackageVisitRulesTest api:AvailableTimeSelectionTest |
| PKG-08 | P1 | 套餐分项地址和重复预约防护 | 客户 | 不同服务有独立锁定地址或尚缺地址 | 提交续约并模拟预约成功后详情刷新失败，随后重试刷新 | 不串用其他服务联系人，缺失地址需填写，刷新成功前不能再次下单 | web:package-followup-booking |
| PKG-09 | P1 | 上门序号和历史记录 | 客户、供应商 | 套餐包含已取消和后续上门记录 | 打开列表与详情，检查缺失序号或同一序号重复的历史数据 | 已取消记录保留原号，后续服务不顶替取消记录，缺少额度时不推断可约次数 | web:package-visit-progress api:SupplierPackageVisitOrderTest api:SupplierMinePackageContactTest |
| PKG-10 | P0 | 放弃未付套餐结算 | 客户、支付系统 | 已创建套餐付款但尚未完成 | 关闭原结算，重复关闭并投递迟到的成功事件 | 先关闭支付意图再释放占用，重复关闭不重复处理，迟到事件不能重开订单 | api:PackageCheckoutAbandonTest |
| PKG-11 | P0 | 自动推荐可约日期和时段 | 客户 | 套餐第 3 次上门受提前 21 小时限制，或原时段已满 | 打开预约和改期页，检查跨天、无共同空档、改选、提交时被占用和套餐到期 | 按迪拜时间选择最早共同可用时段，改期跳过原时段，不越过有效期，换时段需客户确认 | "client:checkout_flow#package appointments respect the exact Dubai cutoff across midnight" "client:package_confirmation_parity#visit 3 skips blocked dates and preselects the first open time" "client:package_confirmation_parity#earliest shared package time can be changed before confirming" "client:package_confirmation_parity#automatic search stops at the last day of the package" "client:package_confirmation_parity#a replacement time waits for customer confirmation" client:package_reschedule_availability |
| PKG-12 | P0 | 组合套餐次数和取消后结案 | 客户 | 套餐标明 visitNumber 或仅有购买快照，包含已取消记录 | 对照列表、详情、续约进度，核对有剩余、进行中及已结案的订单 | 按实际次数展示，取消扣次，前次完成或取消后有余次才可续约，遵守提前 21 小时规则，结案无余次不提示续约 | web:package-visits "web:order-summary-addons#consumed cancellations close a finished order, while pending services and unused balances stay open" "web:package-followup-booking#PC and H5 cap the timeline at the snapshot count and consume cancelled visits before applying the 21h rule" client:package_visit_number |
| PKG-13 | P0 | 已取消次数与已完成次数分开 | 客户 | 套餐有取消记录，订单列表不含上门明细 | 查看已完成加已取消及全部取消的套餐，再核对运营退回次数和继续预约 | 取消按已购套餐和子服务分别统计，不计入完成，不从余额重复扣除，末次取消且不返次的订单归入历史 | api:PackageItemVisitCountTest api:ReleasePackageJourneyTest#customerCancellationForfeitsCreditsAndFurtherBookingsAreRejected web:order-summary-addons web:package-followup-booking client:package_visit_number |
| QUO-01 | P0 | 固定报价审核和修订 | 供应商、平台审核员 | 首版报价 80 AED 已送审 | 通过首版，提交 95 AED 修订并驳回，再以 78 AED 提交并通过 | 驳回需填写原因并回退有效价，过期版本不能重复审核，历史快照仍为 80 AED，新版为 78 AED | api:ReleaseQuoteJourneyTest#fixedQuoteFlowsThroughManualReviewAndRevisionWithoutLosingThePreviousPrice |
| QUO-02 | P0 | 自动审批利润率边界 | 供应商、平台审核员 | 平台含税价 105 AED | 先报 73.51 AED 并驳回，再改报 73.50 AED | 首次驳回后不可派单，修订价达到 30% 利润率后自动通过并生成有效记录 | api:ReleaseQuoteJourneyTest#rejectedFirstQuoteCannotBeAssignedAndCorrectedQuoteAutoApprovesAtThirtyPercent |
| QUO-03 | P0 | 人时计价 | 供应商、平台审核员 | 订单需两人各工作 2.5 小时 | 缺单价时提交，再填每人每小时 18.75 AED 并审核 | 缺失单价时不能提交，审核后按五个人时结算 93.75 AED | api:ReleaseQuoteJourneyTest#personHourQuoteRequiresRateAndUsesFullWorkloadForReviewAndAssignment |
| QUO-04 | P0 | 带材料和不带材料的费率 | 供应商、平台审核员 | 五个人时订单，按材料选项分别报价 | 仅填带材料费率后提交，再同时配置 18 和 16 AED 两档 | 单档不允许提交，选择带材料结算 90 AED，不带材料结算 80 AED | api:ReleaseQuoteJourneyTest#materialHourQuoteNeedsBothRatesAndUsesTheOrderMaterialChoice |
| QUO-05 | P0 | 按数量结算 | 供应商、平台审核员 | 商品配置按数量计价，提交请求声称固定价 | 按 79.95 AED 报价，审核后计算三件订单 | 采用商品配置的计价方式，数量为三，结算金额为 239.85 AED | api:ReleaseQuoteJourneyTest#quantityQuoteUsesTheConfiguredUnitRateAndScalesTheSettlementByOrderQuantity |
| QUO-06 | P0 | 套餐专属服务报价 | 供应商、平台审核员 | 九折套餐含三次同规格服务 | 先尝试未选择套餐或错误规格，再按整包 165 AED 报价 | 非法选择不得入库，平台含税价为 283.50 AED，整包结算 165 AED，不按三次重复计价 | api:ReleaseQuoteJourneyTest#packageOnlyServiceRequiresSelectionAndUsesDiscountedBundleWithoutMultiplyingQuotePerVisit |
| QUO-07 | P0 | 报价草稿保护 | 供应商 | 已有合法草稿 80 AED | 输入零、负价或三位小数，再尝试跨供应商提交或取消选择服务后提交 | 拒绝非法操作，原草稿不变，不发提交通知，不开放派单 | api:ReleaseQuoteJourneyTest#invalidPricesAndUnselectedServicesCannotReplaceOrSubmitADraft |
| QUO-08 | P1 | 报价表导入导出 | 供应商、平台审核员 | 已选择部分服务，数据含普通服务和套餐 | 导出所选项目，导入错误计价列、下架规格及正常报价 | 导出范围与勾选一致，错误行提供原因，套餐和服务按各自工作表解析 | api:SupplierQuoteSheetApplicationTest web:quote-export-selection |
| QUO-09 | P2 | 多语言规格比价 | 平台审核员 | 规格维度可变，部分目录元数据缺失 | 切换语言并比较不同规格报价 | 使用真实规格维度，缺少元数据时保留可读标识，不生成虚假价格 | web:quote-compare-specs |
| QUO-10 | P0 | 供应商手机填写报价 | 供应商 | 普通、人时、材料和数量服务均有可用规格 | 切换计价方式，填写草稿，用数字键盘操作保存和提交 | 切换后清掉旧价，缺失必填价格不可提交，键盘可收起且底部按钮可触达 | supplier:manage |
| QUO-11 | P1 | 移除服务前核对报价 | 运营 | 服务含已提交、已生效或仅有草稿的报价 | 分别检查是否能删除相关服务或规格 | 已生效和审核中的报价阻止移除，纯草稿可清理，附加项也参与校验 | api:SupplierQuoteRemoveGuardTest |
| QUO-12 | P1 | 报价审核队列 | 平台审核员 | 供应商同时存在未报价、待审、被退回和已通过的项目 | 筛选需处理事项并查看证照到期提示 | 待处理排在已处理之前，报价各状态计数与证照临期提示正确 | web:supplier-queue |
| SUP-01 | P1 | 入驻文件校验 | 个人供应商、企业供应商 | 填写税号或上传证明文件 | 分别上传不支持的格式、超限文件及无返回地址的文件 | 填税号需相应证明，不合规文件和未返回地址的上传不标记成功 | client:partner_documents |
| SUP-02 | P1 | 服务区域管理 | 供应商 | 已选择服务区域，存在禁用或越区社区 | 保存有效覆盖区域，再提交禁用区域或不属于所选区域的社区 | 合法配置保留其他资料，越区和禁用选项在写入前被拒绝 | api:SupplierOperationsApplicationTest |
| SUP-03 | P1 | 派单覆盖风险 | 平台运营 | 服务和套餐目录有上架、下架、未知及重复数据 | 分别汇总覆盖风险 | 只统计上架且数值有效的风险，按目录类型和编号去重，缺值不误报 | web:supplier-coverage-risks |
| SUP-04 | P0 | 个人和企业接单分工 | 个人供应商、企业主 | 上门已派给供应商 | 分别由个人、企业接单，再验证已有员工的个人订单 | 个人接单自动分给本人，已有派工不覆盖，企业接单不自动指派 | api:SupplierIndividualAcceptAssignTest |
| SUP-05 | P0 | 供应商员工数据隔离 | 企业主、平台管理员 | 两种账号均有隐藏列表标识 | 分别查询员工分页 | 企业主仅看到本企业员工，具有全局范围的平台管理员仍能查看全部 | api:SupplierStaffPageScopeTest |
| SUP-06 | P0 | 员工按钮权限和操作前复核 | 供应商员工 | 员工只有查看权限，或读取详情后权限变化 | 打开履约详情并尝试推进进度 | 只读账号没有操作按钮，发起写入前再次核验按钮授权 | supplier:orders supplier:orders_widget supplier:release_staff_journey |
| SUP-07 | P0 | 员工商业信息隔离 | 供应商员工 | 已分配且有报价的套餐上门 | 读取员工订单列表和详情 | 不公开报价、供应商结算金额或结算明细 | api:SupplierMinePackageContactTest |
| SUP-08 | P1 | 接单超时和进度提醒 | 调度员、企业主、员工 | 含多次派单以及已接和未接记录 | 扫描响应超时和出发提醒 | 超时按订单和供应商分组，缺少配置使用 20 分钟，提醒按当前履约进度发送 | api:SupplierAcceptTimeoutApplicationTest api:SupplierScheduleRemindersTest |
| SUP-09 | P0 | 已打开的任务被取消 | 供应商员工 | 员工打开已获派任务后，服务端取消该次上门 | 在旧详情页点击出发，重新读取服务端任务状态 | 不发送出发指令，详情显示已取消，后续履约操作全部关闭 | "supplier:release_staff_journey#view-only employee and a stale assigned visit cannot send a departure" |
| SUP-10 | P0 | 企业派工及员工端履约请求 | 企业主、员工 | 同一上门包含可用和停用员工 | 接单、去重派工、员工出发到达和提交图文视频，企业主重看详情 | 操作携带正确的身份和履约编号，停用员工不可分配，最终管理员看见已完成 | "supplier:release_staff_journey#company accepts and assigns one visit, staff delivers it and owner sees completion" |
| SUP-11 | P0 | 到达和完工凭证引导 | 员工 | 上门已出发或已到达 | 分别模拟两平台上传、取消拍照、超大视频、分区和普通完工表单 | 缺少到达照片不可开始，取消拍照不丢草稿，按服务类型检查凭证提示与提交状态 | supplier:orders_widget supplier:orders |
| SUP-12 | P1 | 设置不可接单时间 | 供应商 | 部分服务、区域或全部范围 | 填写周期和时间，分别提交合法与无效时间，选择全部覆盖 | 日期规范化，提交前校验起止时段，全部范围使用约定的空列表 | supplier:manage web:supplier-mobile-forms web:availability-scope |
| SUP-13 | P1 | 供应商资料和收款账户 | 供应商 | 已填写银行资料，另有审核中的资料 | 检查阿联酋 IBAN、SWIFT 和待审表单 | 错误校验码不能通过，选填 SWIFT 仍校验格式，待审资料锁定 | supplier:manage |
| SUP-14 | P1 | 上门导航与客户电话 | 员工 | 订单含地址、坐标或无效导航链接 | 打开导航并在出发前后尝试拨号 | Web 优先使用填写地址，无地址再用坐标或安全链接，App 在出发后才开放客户电话 | web:supplier-map supplier:orders_widget supplier:orders |
| SUP-15 | P0 | 当次上门的客户电话权限 | 供应商、员工 | 同一套餐包含不同进度的上门，另有普通订单 | 在出发前、出发后、已到达、已完成和取消后打开订单并尝试联系客户 | 仅在本次出发至完成前允许联系，不能使用其他上门或订单头的电话 | api:SupplierMinePackageContactTest "supplier:orders#customer contact follows the selected active visit, not the package" supplier:orders_widget web:supplier-mine-orders web:supplier-staff-orders-h5 |
| SET-01 | P0 | 派单结算快照 | 平台财务、供应商 | 已派单并冻结报价，随后报价有变动 | 再次同步供应商，随后追加已支付的附加项 | 已有结算不按新价重算，仅追加对应附加项金额，保留税额字段 | api:OrderSupplierSettlementApplicationTest |
| SET-02 | P0 | 套餐按次分摊和尾差 | 平台财务、供应商 | 套餐报价及附加项不能按上门次数整除 | 将报价分配到每次履约，再核对合计及一分金额 | 尾差计入最后一次，各次之和与原总额一致，加购仅影响附加项份额 | api:PackageVisitSettlementAllocatorTest |
| SET-03 | P1 | 取消后的供应商结算展示 | 供应商 | 既有正常上门又有已取消上门 | 打开订单结算明细并核对每次份额 | 取消上门保留序号且金额为零，供应商端使用供应商结算口径，不展示客户支付额作为结算 | api:SupplierSettlementViewTest supplier:order_detail_parity |
| SET-04 | P0 | 当前上门与实际履约进度 | 供应商 | 同一套餐包含进行中、服务完成、取消、待预约记录 | 查看上门列表和结算明细，分别模拟完整返回和仅有结算数据 | 本次标记和实际进度同时可见，取消为零，未预约保留分摊 | "supplier:order_detail_parity#currentVisit does not replace visit progress or settlement status" "supplier:order_detail_parity#settlement-only visits retain current, cancelled and pending states" supplier:orders_widget |
| SET-05 | P0 | 结算明细与员工可见范围 | 供应商、员工 | 一口价只报附加项，另有按次结算的套餐 | 分别用主账号和员工账号查看订单 | 主账号看到名称、数量、单位和实际金额，套餐按对应上门分摊，员工无结算金额 | "web:supplier-portal-workflow#owner desktop and H5 render localized settlement lines without showing the quoted price" web:supplier-mine-orders web:supplier-staff-orders-h5 api:SupplierSettlementViewTest |
| MSG-01 | P0 | 客户消息一致性和去重 | 客户 | 订单事件重复或交易回滚，设备曾切换账号 | 写入通知并尝试向已失效会话投递 | 回滚不留通知，重复事件不重复写入，已撤销会话不能继续接收 | api:ClientBookingNotificationStoreTest |
| MSG-02 | P1 | 迟到提醒 | 客户 | 同一上门时间有多条服务记录，另有已到达和取消的订单 | 连续扫描迟到事件并检查后续提醒时距 | 同一有效时段只提醒一次，排除已到达、取消、未付款及过期预约 | api:ClientArrivalDelayNotificationsTest |
| MSG-03 | P0 | 企业主接收员工进度 | 企业主、员工 | 员工已获派并开始服务 | 连续处理出发、到达、完工事件，重放同一阶段 | 每个阶段只为对应企业管理员排队一次，不发送给其他员工 | api:SupplierOrderNotificationStoreTest |
| MSG-04 | P1 | 改期通知和回执 | 企业主、员工 | 同一上门时间发生变更 | 重复触发通知，由员工和企业主分别打开 | 通知保留原时段和新时段，相同变更不重复，员工查看不代替企业主处理 | api:SupplierOrderNotificationStoreTest supplier:supplier_notifications |
| MSG-05 | P1 | 取消与退款消息时序 | 客户、客服 | 取消后支付方尚未确认退款 | 先处理取消，再依次处理退款待确认和成功结果 | 取消通知及时触发，待确认不宣告退款成功，成功通知使用实际金额 | api:OrderWhatsAppFlowNotifierTest |
| MSG-06 | P1 | 客户推送授权与设备变更 | 客户 | 首次登录、已拒绝授权或设备令牌更新 | 请求授权、刷新令牌、关闭推送 | 尊重拒绝或关闭选择，获授权后以当前语言和最新令牌注册 | client:customer_push |
| MSG-07 | P0 | 改期待办、已读和列表顺序 | 运营、供应商、客户 | 订单改期后产生多方待办 | 分别查询未读，客户查详情，按上门读取，前端展示服务端顺序 | 平台与供应商待办独立，客户查看不清除供应商提示，只影响对应上门 | api:OrderAttentionApplicationTest#rescheduleIsUnreadForPlatformAndTheAssignedSupplierSeparately api:SupplierMineSortTest web:supplier-mine-orders |
| MSG-08 | P0 | 推送跳转与切换账号 | 员工、管理员 | 收到派工或取消通知，旧会话仍在加载 | 前台收到、点击打开、切换账号后返回旧响应 | 校验当前收件人和履约编号，旧会话不能打开原账号订单，取消后重新核对状态 | supplier:supplier_notifications |
| MKT-01 | P0 | 优惠券计价和门槛 | 客户 | 含主服务和附加项的订单 | 分别核对百分比封顶、最低消费和多档满减 | 附加项计入适用金额，执行优惠上限和最低门槛，按已达到的最高档计算 | api:CouponQuoteTest |
| MKT-02 | P0 | 优惠券占用和核销 | 客户、支付系统 | 订单已选可用优惠券 | 试算、重复下单占用并重复处理支付成功 | 试算不写核销记录，同订单不能重复占用，付款只计一次 | api:CouponRedemptionApplicationTest |
| MKT-03 | P1 | 变更选项使旧优惠失效 | 客户 | 优惠码验证请求尚未返回 | 修改预约选项后返回旧报价，重新选码、验证和移除 | 过期报价不应用，验证结果仅对提交时选项有效，失败可重试 | web:promo-code-selection client:voucher_code_flow |
| MKT-04 | P0 | 限时活动库存 | 客户、营销运营 | 活动有数量上限，最后一个名额被并发占用 | 先试价再锁定名额，模拟库存已用完，随后取消占用 | 试价不消耗库存，名额不足时锁定失败，取消释放已占名额 | api:CampaignPricingApplicationTest |
| MKT-05 | P1 | 活动入口及目标商品 | 客户、营销运营 | 活动包含服务或套餐，并有已结束的活动 | 从活动列表进入商品，再打开过期活动 | 路由匹配目标商品，随活动携带的券只传给首次选中项，过期活动不显示可订卡片 | client:campaign_services api:CampaignRulesTest |
| ACC-01 | P0 | 登录验证码切换渠道 | 客户 | 手机验证码返回需改用邮箱的提示 | 从手机验证切换到邮箱，修改原手机号后接收旧结果 | 按明确的服务端提示切换，旧手机号的迟到结果不能建立登录会话 | web:client-auth-verification client:verification_channel |
| ACC-02 | P0 | 退出登录与会话过期 | 客户 | 存在尚未完成的登录写入或旧账号请求 | 退出、重新登录，随后返回旧会话的未授权响应 | 退出优先于迟到写入，过期凭证清理，旧请求不清除新会话 | client:auth_address_flow |
| ACC-03 | P0 | 客户注销申请和访问控制 | 客户 | 账号已登录或已完成注销 | 确认注销申请，等待处理，完成后用原凭证访问 | 待处理不显示为已完成，已注销账号即使凭证未过期也不能继续访问 | web:account-deletion client:account_deletion api:ClientAccountAccessServiceTest |
| ACC-04 | P0 | 供应商工作台权限隔离 | 供应商员工 | 仅具备员工和订单权限，详情请求被拒绝 | 进入工作台并模拟未登录或无权限响应 | 员工授权不能解锁企业主管理页，访问被拒时不回退到高权限接口 | supplier:auth_core supplier:workspace |
| ACC-05 | P0 | 平台菜单和写入权限 | 平台管理员 | 按钮已纳入权限目录，分别配置授权与未授权角色 | 查看页面按钮并尝试调用受控写入接口 | 按权限决定按钮可见性，服务端按对应按钮授权检查写操作 | web:admin-button-permission api:AdminButtonPermissionTest |
| ACC-06 | P1 | 多语言与窄屏注册 | 客户 | 新装客户端，屏宽 320 与 390 | 切换阿拉伯语后重进，打开登录和注册页 | 首装默认英文，语言和布局方向持久化，阿语键与占位符完整，窄屏表单可布局 | client:arabic_locale |
| ACC-07 | P0 | 后台菜单重组和授权同步 | 超管、受委托平台账号、供应商、员工 | 准备迁移前后目录及仅分配单个页面或按钮的账号 | 访问分组、切换语言、搜索和修改勾选，保存后重载并尝试访问未授权页 | 目录只指向可访问的子页，老链接仍可用，展示目录不授予页面，供应商工作台与平台账号隔离 | web:admin-package-menu web:admin-permission-editor web:supplier-mobile-navigation api:AdminMenuCentersTest api:MenuAssignmentScopeTest |
