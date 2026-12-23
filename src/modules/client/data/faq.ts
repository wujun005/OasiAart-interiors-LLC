export type FaqAnswerPart = {
  text: string
  to?: string
  href?: string
}

export type FaqGroup = {
  title: string
  items: Array<{
    question: string
    answer: FaqAnswerPart[]
  }>
}

const text = (value: string): FaqAnswerPart => ({ text: value })
const terms = (label = "Terms & Conditions"): FaqAnswerPart => ({
  text: label,
  to: "/terms",
})
const whatsapp = (label = "WhatsApp"): FaqAnswerPart => ({
  text: label,
  href: "https://wa.me/971502100284/?text=Hi%2C+I%E2%80%99m+interested+in+HourX+services.+Could+you+please+help+me%3F",
})
const dataDeletion = (label = "Data Deletion Request"): FaqAnswerPart => ({
  text: label,
  to: "/data-deletion",
})
const partnerPage = (label = "Become a Partner"): FaqAnswerPart => ({
  text: label,
  to: "/join-us",
})

const chineseFaqGroups: FaqGroup[] = [
  {
    title: "服务",
    items: [
      { question: "你们提供哪些服务？", answer: [text("HourX 为迪拜各区的客户对接经过审核的服务合作方，提供家庭保洁、空调服务、除虫消毒、家居维修、布艺清洁、刷漆和上门 SPA，并提供优惠服务套餐。在网站上选择服务即可查看价格和可预约时间。")] },
      { question: "服务由谁提供？", answer: [text("HourX 负责预约和收款，每项服务由经过我们审核后入驻平台的合作公司提供。")] },
      { question: "你们提供哪些家庭保洁服务？", answer: [text("按小时计费的基础家庭保洁，以及公寓和别墅深度清洁。按小时保洁可选择 2 至 6 小时（最低 2 小时起）、1 至 3 名保洁员，以及是否需要清洁用品。")] },
      { question: "保洁时可以加项吗？", answer: [text("可以。基础家庭保洁提供熨烫、烤箱或冰箱内部清洁、户外局部清洁等加项。可在下单时添加，也可下单后在“我的预约”中通过 Add Add-ons 加单。所有加项均通过 HourX 平台支付，请勿直接付款给服务人员。")] },
      { question: "需要我自备清洁用品或工具吗？", answer: [text("家庭保洁可自选：选择“含用品”由保洁员自带，选择“不含用品”则由您提供清洁剂和用品。其他服务由服务人员自带所需工具。")] },
      { question: "你们提供哪些空调服务？", answer: [text("针对迪拜高温环境的空调清洗、保养和维修。经验丰富的技师会排查故障、彻底清洁，让空调稳定制冷。")] },
      { question: "你们提供哪些除虫服务？", answer: [text("为公寓和别墅提供消毒和除虫服务，涵盖日常表面消毒，以及蟑螂、蚂蚁、臭虫和常规害虫的处理。")] },
      { question: "除虫后还有虫怎么办？", answer: [text("除虫服务提供 7 天保障。如 7 天内有明确证据显示仍有害虫，请发照片给我们，我们会安排免费复处理。")] },
      { question: "可以做哪些家居维修？", answer: [text("日常基础维修，如电视安装、杂项维修、门锁维修、水管和电路维修，均按小时计费。")] },
      { question: "维修有保修吗？", answer: [text("有。维修和安装服务提供 14 天保修。如 14 天内同一问题再次出现，请联系客服，我们会安排免费修复。")] },
      { question: "布艺清洁包括什么？", answer: [text("沙发、地毯、床垫和窗帘的专业清洁，去除日常灰尘、污渍和脏污。")] },
      { question: "你们提供刷漆服务吗？", answer: [text("提供。我们使用优质涂料提供公寓刷漆和墙面翻新服务。白色刷漆为固定价格；定制颜色刷漆需询价，请在网站提交询价或通过 "), whatsapp(), text(" 联系我们。")] },
      { question: "有上门按摩吗？", answer: [text("有。上门 SPA 由合作公司经验丰富、经过审核的按摩师提供放松按摩、深层组织按摩、运动按摩、热石按摩和淋巴引流按摩，可选单人或双人，60 或 90 分钟。")] },
      { question: "服务人员经过审核吗？", answer: [text("是的。所有服务合作方在入驻平台前都经过审核和认证。")] },
      { question: "可以指定同一位服务人员或保洁团队吗？", answer: [text("可以。请联系客服，我们会根据合作方的排班尽量安排。套餐上门同样适用。")] },
    ],
  },
  {
    title: "预约",
    items: [
      { question: "如何预约服务？", answer: [text("选择服务和选项，选择日期和时间，填写地址，确认信息后在线安全支付。也可以通过 "), whatsapp(), text(" 联系我们。")] },
      { question: "预约需要注册账号吗？", answer: [text("需要，方便您查看预约和保存信息。可使用 WhatsApp 验证码或邮箱登录。")] },
      { question: "可以一次预约多项服务吗？", answer: [text("可以。把所需服务加入购物车，一起付款即可。")] },
      { question: "可以帮家人预约吗？", answer: [text("可以。预约时填写对方的地址和联系方式即可。")] },
      { question: "最早可以提前多久预约？", answer: [text("可预约最近的可用时段，或任何显示为可预约的日期。")] },
      { question: "在哪里查看我的预约？", answer: [text("在“我的账户”中进入“我的预约”，即可查看所有预约及其状态。")] },
      { question: "预约后可以改地址吗？", answer: [text("请尽快联系客服。服务人员一旦分配，可能无法更改。")] },
      { question: "服务人员无法进入我家怎么办？", answer: [text("请确保预约时间内住所安全且可进入。如未提供进入条件，或现场不安全、无法进入，该预约不予退款。")] },
    ],
  },
  {
    title: "改期、取消与退款",
    items: [
      { question: "可以改期吗？", answer: [text("可以。预约可在开始前 2 小时以上免费改期，视可用时段而定。")] },
      { question: "可以取消预约吗？", answer: [text("可以，在“我的预约”中操作。确认取消前会显示相关费用和预计退款金额。")] },
      { question: "取消后能退款吗？", answer: [text("开始前 3 小时以上取消，退还已付金额并扣除 3.9% + AED 1 的支付手续费。开始前 3 小时内或服务开始后取消，不予退款。")] },
      { question: "如果 HourX 无法提供服务怎么办？", answer: [text("您可选择改约新时间或全额退款，不扣手续费。")] },
      { question: "退款需要多久？", answer: [text("退款原路返回，一般需 5–10 个工作日，视银行而定。退款发起后我们会发邮件通知您。")] },
    ],
  },
  {
    title: "价格与支付",
    items: [
      { question: "支持哪些支付方式？", answer: [text("银行卡、Apple Pay 和 Google Pay，通过 Stripe 安全处理。我们不会保存您的卡信息。")] },
      { question: "价格含 VAT 吗？", answer: [text("含。所有显示价格均已包含 5% VAT，付款前会在订单摘要中列出税额。")] },
      { question: "会有额外收费吗？", answer: [text("只对您选择的加项收费，如加时、加技师、清洁用品或额外任务。可在下单时或之后在“我的预约”中添加，按标价收费，且只能通过 HourX 支付。")] },
      { question: "可以开税务发票吗？", answer: [text("可以。服务完成后联系客服即可申请。")] },
      { question: "有优惠活动或优惠码吗？", answer: [text("有。当前活动显示在首页。如有优惠码，请在下单时填写。每笔预约限用一个优惠。")] },
    ],
  },
  {
    title: "套餐",
    items: [
      { question: "什么是 HourX 套餐？", answer: [text("套餐让您以优惠价格预约多次上门或组合多项服务。")] },
      { question: "有哪些套餐？", answer: [text("家庭保洁、深度清洁、保洁 + 空调、空调年度保养、分体空调清洗，以及刷漆 + 深度清洁套餐。具体选项和价格请查看网站。")] },
      { question: "套餐有优惠吗？", answer: [text("有。与单独预约相比更省钱，选择时会显示优惠金额。")] },
      { question: "如何预约套餐？", answer: [text("选择套餐和选项，选择首次上门的日期和时间、填写地址并付款。其余上门可之后在“我的套餐”中安排。")] },
      { question: "套餐有效期多久？", answer: [text("每个套餐名称下方会显示有效期，例如“60 天内使用”。详情请在购买前查看"), terms("《预约与套餐条款》"), text("。")] },
      { question: "保洁套餐包括什么？", answer: [text("仅包括列明的服务和任务。基础保洁套餐不含深度清洁；建筑垃圾清运和高空外窗清洁除非特别注明，否则不包括。")] },
      { question: "套餐包含几台空调？", answer: [text("仅包含所选选项中列明的空调数量，额外台数可能另行收费。")] },
      { question: "套餐的上门可以取消或改期吗？", answer: [text("套餐上门不能取消。每次上门可改期一次，新日期最早为次日，视可用时段而定。")] },
      { question: "未使用的套餐次数可以退款吗？", answer: [text("不可以。未使用的次数不予退款。")] },
      { question: "套餐可以使用优惠码吗？", answer: [text("可以。预约套餐时可使用优惠码，只需在结账时填写，优惠金额将从套餐价格中扣除。")] },
      { question: "套餐会自动续费吗？", answer: [text("不会。需要时可随时购买新套餐。")] },
    ],
  },
  {
    title: "客服与账户",
    items: [
      { question: "你们在哪里提供服务？", answer: [text("阿联酋迪拜。")] },
      { question: "周日可以上门吗？", answer: [text("可以。服务每周 7 天均可预约，视可用时段而定。")] },
      { question: "客服时间是什么时候？", answer: [text("周一至周六 9:00–18:00。周日客服休息，但已预约的服务照常进行。")] },
      { question: "如何联系客服？", answer: [text("发邮件至 support@hourxportal.com，或通过 WhatsApp +971 50 210 0284 联系我们。也可以直接打开 "), whatsapp(), text("。")] },
      { question: "服务中物品损坏怎么办？", answer: [text("请在服务结束后 24 小时内向客服团队报告损坏情况，且必须附上损坏物品的照片。如有该物品在服务前的照片，也请一并提供。随后我们会与服务合作方一起核实并解决问题。")] },
      {
        question: "如何删除账户或个人数据？",
        answer: [text("登录后在账户设置或网站页脚的“"), dataDeletion("数据删除申请"), text("”中提交，可在该处查看处理进度。")],
      },
      { question: "有手机 App 吗？", answer: [text("有。HourX App 现已在 iOS 和 Android 上线，可在 App Store 或 Google Play 下载。")] },
      {
        question: "我的公司如何成为服务合作方？",
        answer: [text("我们只与服务公司合作。请发邮件至 partner@hourxportal.com，或在网站 "), partnerPage("Become a Partner"), text(" 页面点击 Apply Now 注册。")],
      },
    ],
  },
]

const englishFaqGroups: FaqGroup[] = [
  {
    title: "Services",
    items: [
      { question: "What services do you offer?", answer: [text("HourX connects you with vetted service partners for Home Cleaning, AC Services, Pest Control, Home Repairs, Fabric Care, Painting and Home Spa across Dubai, plus discounted service packages. Choose a service on our website to see prices and available times.")] },
      { question: "Who provides the services?", answer: [text("HourX handles your booking and payment. Each service is delivered by a partner company that we vet before it joins the platform.")] },
      { question: "What home cleaning services do you offer?", answer: [text("Hourly basic home cleaning, plus apartment and villa deep cleaning. For hourly cleaning, you choose 2 to 6 hours (minimum 2 hours), 1 to 3 cleaners and whether you need cleaning materials.")] },
      { question: "Can I add extra tasks to my home cleaning?", answer: [text("Yes. Basic Home Cleaning offers add-ons such as ironing, inside oven or fridge cleaning and outdoor spot cleaning. Add them when booking, or later with Add Add-ons in My Bookings. All add-ons are paid through HourX. Please don’t pay your service professional directly.")] },
      { question: "Do I need to provide cleaning supplies or tools?", answer: [text("For home cleaning, you choose: With Materials means your cleaner brings them, and Without Materials means you provide the cleaning products and supplies. For other services, your service professional brings the tools needed.")] },
      { question: "What AC services do you offer?", answer: [text("AC cleaning, maintenance and repair built for Dubai’s heat. Experienced technicians diagnose faults, clean thoroughly and keep your AC cooling reliably.")] },
      { question: "What pest control services do you offer?", answer: [text("Disinfection and pest control for apartments and villas, from disinfecting everyday surfaces to treating cockroaches, ants and bed bugs, including general pest control.")] },
      { question: "What if pests remain after treatment?", answer: [text("Pest control comes with a 7-day guarantee. If there is clear evidence that pests remain within 7 days, send us photos and we’ll arrange a free follow-up treatment.")] },
      { question: "What home repairs can you help with?", answer: [text("Basic, everyday jobs such as TV installation, handyman work, lock repairs, plumbing and electrical repairs, all charged by the hour.")] },
      { question: "Is there a warranty on repairs?", answer: [text("Yes. Repair and installation work comes with a 14-day warranty. If the same issue returns within 14 days, contact support and we’ll arrange a free fix.")] },
      { question: "What does Fabric Care cover?", answer: [text("Professional cleaning for sofas, carpets, mattresses and curtains, removing everyday dust, stains and dirt.")] },
      { question: "Do you offer painting?", answer: [text("Yes. We offer apartment painting and wall refresh services using premium paints. White painting has a fixed price. Custom colour painting is priced by quote: send an inquiry on our website or message us on "), whatsapp(), text(".")] },
      { question: "Do you offer massage at home?", answer: [text("Yes. Home Spa offers relaxation, deep tissue, sports, hot stone and lymphatic drainage massages by experienced, vetted therapists from our partner companies. Choose single or couples sessions of 60 or 90 minutes.")] },
      { question: "Are your professionals verified?", answer: [text("Yes. All service partners on HourX are vetted and verified before they join the platform.")] },
      { question: "Can I request the same professional or cleaning team?", answer: [text("Yes. Contact support and we’ll ask your service partner to arrange it, subject to their availability. This also applies to package visits.")] },
    ],
  },
  {
    title: "Booking",
    items: [
      { question: "How do I book a service?", answer: [text("Choose a service and your options, pick a date and time, enter your address, review the details and pay securely online. You can also contact us on "), whatsapp(), text(".")] },
      { question: "Do I need an account to book?", answer: [text("Yes, so you can track your bookings and save your details. You can sign in with a WhatsApp code or your email address.")] },
      { question: "Can I book more than one service at a time?", answer: [text("Yes. Add all the services you need to your cart and pay for them together.")] },
      { question: "Can I book for someone else, like a family member?", answer: [text("Yes. Just enter their address and contact details when booking.")] },
      { question: "How far in advance can I book?", answer: [text("You can book the next available time slot or any date shown as available.")] },
      { question: "Where can I check my booking?", answer: [text("Go to My Bookings in My Account to see all your bookings and their status.")] },
      { question: "Can I change my address after booking?", answer: [text("Contact support right away. Once a professional is assigned, it may be too late to change.")] },
      { question: "What if the professional can’t access my home?", answer: [text("Please make sure your home is safe and accessible at the booked time. If access isn’t provided, or the premises are unsafe or inaccessible, the booking can’t be refunded.")] },
    ],
  },
  {
    title: "Rescheduling, Cancellations & Refunds",
    items: [
      { question: "Can I reschedule a booking?", answer: [text("Yes. Bookings can be rescheduled free of charge more than 2 hours before the scheduled start time, subject to available time slots.")] },
      { question: "Can I cancel a booking?", answer: [text("Yes, from My Bookings. Before you confirm, we show any fee and your estimated refund.")] },
      { question: "Will I get a refund if I cancel?", answer: [text("If you cancel more than 3 hours before the start time, you’re refunded the amount you paid minus a payment processing fee of 3.9% + AED 1. Cancellations within 3 hours of the start time, or after the service has started, aren’t refundable.")] },
      { question: "What if HourX can’t deliver my service?", answer: [text("You can choose a new time or a full refund, with no processing fee deducted.")] },
      { question: "How long do refunds take?", answer: [text("Refunds go back to your original payment method and usually take 5–10 business days, depending on your bank. We’ll email you once the refund is started.")] },
    ],
  },
  {
    title: "Pricing & Payment",
    items: [
      { question: "What payment methods do you accept?", answer: [text("Cards, Apple Pay and Google Pay, processed securely through Stripe. We never store your card details.")] },
      { question: "Is VAT included in the price?", answer: [text("Yes. All prices shown include 5% VAT. The VAT amount is shown in your order summary before you pay.")] },
      { question: "Will I be charged anything extra?", answer: [text("Only for add-ons you choose, such as extra hours, an extra technician, materials or extra tasks. Add them through HourX when booking or later in My Bookings. They’re charged at the listed rates and paid through HourX only.")] },
      { question: "Can I get a tax invoice?", answer: [text("Yes. Contact support to request a tax invoice for a completed booking.")] },
      { question: "Do you have offers or voucher codes?", answer: [text("Yes. Current offers are shown on our home page. If you have a voucher code, add it when booking. One offer can be used per booking.")] },
    ],
  },
  {
    title: "Packages",
    items: [
      { question: "What are HourX packages?", answer: [text("Packages let you book multiple visits or combine services at discounted rates.")] },
      { question: "What packages are available?", answer: [text("We offer Home Cleaning, Deep Cleaning, Cleaning & AC, AC Annual Care, Split AC Cleaning, and Painting with Deep Cleaning packages. Check our website for options and prices.")] },
      { question: "Do packages offer discounts?", answer: [text("Yes. Packages offer savings compared to booking services separately. Discounts are shown during selection.")] },
      { question: "How do I book a package?", answer: [text("Select your package and options, then book your first visit by choosing a date and time, entering your address and paying. You can schedule the remaining visits later from My Packages.")] },
      { question: "How long is my package valid?", answer: [text("Each package shows its validity under the package name, for example “Use within 60 days”. Full details are in the "), terms("Booking & Package Terms"), text(", so please check them before purchasing.")] },
      { question: "What is included in a cleaning package?", answer: [text("Only the listed services and tasks. Basic cleaning packages don’t include deep cleaning. Construction waste removal and high external window cleaning are excluded unless specified.")] },
      { question: "How many AC units are included in a package?", answer: [text("Packages cover only the AC units specified in your selected option. Extra units may incur additional charges.")] },
      { question: "Can I cancel or reschedule a package visit?", answer: [text("Package visits can’t be cancelled. Each visit can be rescheduled once, to the next day or later, subject to available time slots.")] },
      { question: "Can I get a refund for unused package visits?", answer: [text("No. Unused visits are non-refundable.")] },
      { question: "Can I use a voucher code with a package?", answer: [text("Yes. You can add a voucher code when you book a package. Just enter it at checkout and the discount will be applied to your package price.")] },
      { question: "Do packages renew automatically?", answer: [text("No. You can buy a new package whenever you need one.")] },
    ],
  },
  {
    title: "Support & Account",
    items: [
      { question: "Where do you operate?", answer: [text("Dubai, UAE.")] },
      { question: "Do you provide services on Sundays?", answer: [text("Yes. Services are available 7 days a week, subject to available time slots.")] },
      { question: "What are your customer support hours?", answer: [text("Monday to Saturday, 9am–6pm. Support is closed on Sundays, but services still go ahead as booked.")] },
      { question: "How do I contact support?", answer: [text("Email support@hourxportal.com or message us on WhatsApp at +971 50 210 0284. You can also open "), whatsapp(), text(" directly.")] },
      { question: "What if something is damaged during a service?", answer: [text("Report the damage to our support team within 24 hours of the service. Photos of the damaged item are mandatory. If you have a photo of the item from before the service, please include it as well. We will then look into it with your service partner and resolve the issue.")] },
      {
        question: "How do I delete my account or data?",
        answer: [text("Sign in and submit a request through “"), dataDeletion(), text("” in your account settings or the website footer. You can check its status there.")],
      },
      { question: "Do you have a mobile app?", answer: [text("Yes. The HourX app is now available on iOS and Android. You can download it from the App Store or Google Play.")] },
      {
        question: "How can my company become a service partner?",
        answer: [text("We partner with service companies only. Email partner@hourxportal.com, or go to "), partnerPage(), text(" on our website and select Apply Now to register.")],
      },
    ],
  },
]

const arabicFaqGroups: FaqGroup[] = [
  {
    title: "الخدمات",
    items: [
      { question: "ما الخدمات التي تقدمونها؟", answer: [text("تربطك HourX بشركاء خدمة تم التحقق منهم لتنظيف المنزل، وخدمات المكيف، ومكافحة الحشرات، والإصلاحات المنزلية، والعناية بالأقمشة، والطلاء، والسبا المنزلي في أنحاء دبي، إضافة إلى باقات خدمات مخفّضة. اختر خدمة على موقعنا لرؤية الأسعار والأوقات المتاحة.")] },
      { question: "من يقدّم الخدمات؟", answer: [text("تتولى HourX حجزك والدفع. تقدّم كل خدمة شركة شريكة نتحقق منها قبل انضمامها إلى المنصة.")] },
      { question: "ما خدمات تنظيف المنزل التي تقدمونها؟", answer: [text("تنظيف منزلي أساسي بالساعة، إضافة إلى التنظيف العميق للشقق والفلل. للتنظيف بالساعة تختار من ساعتين إلى 6 ساعات (بحد أدنى ساعتان)، ومن منظف واحد إلى 3 منظفين، وما إذا كنت تحتاج مواد التنظيف.")] },
      { question: "هل يمكنني إضافة مهام إضافية إلى تنظيف المنزل؟", answer: [text("نعم. يوفّر تنظيف المنزل الأساسي إضافات مثل الكي، وتنظيف داخل الفرن أو الثلاجة، وتنظيف البقع الخارجية. أضفها عند الحجز، أو لاحقاً عبر Add Add-ons في حجوزاتي. تُدفع كل الإضافات عبر HourX. يرجى عدم الدفع مباشرة لمختص الخدمة.")] },
      { question: "هل أحتاج إلى توفير مواد أو أدوات التنظيف؟", answer: [text("لتنظيف المنزل تختار: مع المواد يعني أن المنظف يحضرها، وبدون مواد يعني أنك توفّر منتجات ومواد التنظيف. للخدمات الأخرى يحضر مختص الخدمة الأدوات اللازمة.")] },
      { question: "ما خدمات المكيف التي تقدمونها؟", answer: [text("تنظيف المكيف وصيانته وإصلاحه بما يناسب حرارة دبي. يشخّص الفنيون ذوو الخبرة الأعطال، وينظفون جيداً، ويحافظون على تبريد موثوق.")] },
      { question: "ما خدمات مكافحة الحشرات التي تقدمونها؟", answer: [text("تعقيم ومكافحة حشرات للشقق والفلل، من تعقيم الأسطح اليومية إلى معالجة الصراصير والنمل وبق الفراش، بما في ذلك مكافحة الحشرات العامة.")] },
      { question: "ماذا لو بقيت الحشرات بعد المعالجة؟", answer: [text("تأتي مكافحة الحشرات مع ضمان لمدة 7 أيام. إذا وُجد دليل واضح على بقاء الحشرات خلال 7 أيام، أرسل لنا صوراً وسنرتب معالجة متابعة مجانية.")] },
      { question: "ما الإصلاحات المنزلية التي يمكنكم المساعدة فيها؟", answer: [text("أعمال يومية أساسية مثل تركيب التلفزيون، وأعمال الصيانة العامة، وإصلاح الأقفال، والسباكة، والإصلاحات الكهربائية، وكلها تُحتسب بالساعة.")] },
      { question: "هل هناك ضمان على الإصلاحات؟", answer: [text("نعم. تأتي أعمال الإصلاح والتركيب مع ضمان لمدة 14 يوماً. إذا عادت المشكلة نفسها خلال 14 يوماً، تواصل مع الدعم وسنرتب إصلاحاً مجانياً.")] },
      { question: "ماذا تشمل العناية بالأقمشة؟", answer: [text("تنظيف احترافي للأرائك والسجاد والمراتب والستائر، لإزالة الغبار والبقع والأوساخ اليومية.")] },
      { question: "هل تقدمون خدمة الطلاء؟", answer: [text("نعم. نقدّم طلاء الشقق وتجديد الجدران بدهانات عالية الجودة. الطلاء الأبيض بسعر ثابت. الطلاء بلون مخصص يُسعَّر بعرض سعر: أرسل استفساراً على موقعنا أو راسلنا عبر "), whatsapp(), text(".")] },
      { question: "هل تقدمون مساجاً في المنزل؟", answer: [text("نعم. يقدّم السبا المنزلي مساج الاسترخاء والأنسجة العميقة والرياضي والأحجار الساخنة والتصريف اللمفاوي على يد معالجين ذوي خبرة تم التحقق منهم من شركاتنا الشريكة. اختر جلسة فردية أو للأزواج لمدة 60 أو 90 دقيقة.")] },
      { question: "هل يتم التحقق من المختصين؟", answer: [text("نعم. يتم فحص كل شركاء الخدمة في HourX والتحقق منهم قبل انضمامهم إلى المنصة.")] },
      { question: "هل يمكنني طلب المختص نفسه أو فريق التنظيف نفسه؟", answer: [text("نعم. تواصل مع الدعم وسنطلب من شريك الخدمة ترتيب ذلك حسب توافرهم. ينطبق هذا أيضاً على زيارات الباقات.")] },
    ],
  },
  {
    title: "الحجز",
    items: [
      { question: "كيف أحجز خدمة؟", answer: [text("اختر خدمة وخياراتك، وحدد التاريخ والوقت، وأدخل عنوانك، وراجع التفاصيل وادفع بأمان عبر الإنترنت. يمكنك أيضاً التواصل معنا عبر "), whatsapp(), text(".")] },
      { question: "هل أحتاج إلى حساب للحجز؟", answer: [text("نعم، حتى تتمكن من متابعة حجوزاتك وحفظ بياناتك. يمكنك تسجيل الدخول برمز WhatsApp أو بعنوان بريدك الإلكتروني.")] },
      { question: "هل يمكنني حجز أكثر من خدمة في الوقت نفسه؟", answer: [text("نعم. أضف كل الخدمات التي تحتاجها إلى السلة وادفع لها معاً.")] },
      { question: "هل يمكنني الحجز لشخص آخر، مثل أحد أفراد العائلة؟", answer: [text("نعم. أدخل عنوانه وبيانات التواصل عند الحجز.")] },
      { question: "إلى أي مدى مسبقاً يمكنني الحجز؟", answer: [text("يمكنك حجز أقرب وقت متاح أو أي تاريخ يظهر كمتاح.")] },
      { question: "أين أتحقق من حجزي؟", answer: [text("اذهب إلى حجوزاتي في حسابي لرؤية كل الحجوزات وحالتها.")] },
      { question: "هل يمكنني تغيير العنوان بعد الحجز؟", answer: [text("تواصل مع الدعم فوراً. بعد تعيين المختص قد يتعذر التغيير.")] },
      { question: "ماذا لو لم يستطع المختص دخول منزلي؟", answer: [text("يرجى التأكد من أن منزلك آمن ويمكن دخوله في الوقت المحجوز. إذا لم يُتح الدخول، أو كان المكان غير آمن أو يتعذر الوصول إليه، فلا يمكن استرداد الحجز.")] },
    ],
  },
  {
    title: "إعادة الجدولة والإلغاء والاسترداد",
    items: [
      { question: "هل يمكنني إعادة جدولة الحجز؟", answer: [text("نعم. يمكن إعادة جدولة الحجوزات مجاناً قبل أكثر من ساعتين من وقت البدء المحدد، حسب الأوقات المتاحة.")] },
      { question: "هل يمكنني إلغاء الحجز؟", answer: [text("نعم، من حجوزاتي. قبل التأكيد نعرض أي رسوم ومبلغ الاسترداد التقديري.")] },
      { question: "هل أحصل على استرداد إذا ألغيت؟", answer: [text("إذا ألغيت قبل أكثر من 3 ساعات من وقت البدء، يُعاد إليك المبلغ الذي دفعته بعد خصم رسوم معالجة الدفع 3.9% + 1 د.إ. الإلغاء خلال 3 ساعات من وقت البدء، أو بعد بدء الخدمة، غير قابل للاسترداد.")] },
      { question: "ماذا لو لم تستطع HourX تقديم خدمتي؟", answer: [text("يمكنك اختيار وقت جديد أو استرداد كامل، من دون خصم رسوم المعالجة.")] },
      { question: "كم يستغرق الاسترداد؟", answer: [text("يعود الاسترداد إلى وسيلة الدفع الأصلية ويستغرق عادة 5–10 أيام عمل، حسب مصرفك. سنراسلك بالبريد عند بدء الاسترداد.")] },
    ],
  },
  {
    title: "الأسعار والدفع",
    items: [
      { question: "ما طرق الدفع التي تقبلونها؟", answer: [text("البطاقات وApple Pay وGoogle Pay، وتتم معالجتها بأمان عبر Stripe. لا نخزن بيانات بطاقتك.")] },
      { question: "هل ضريبة القيمة المضافة مشمولة في السعر؟", answer: [text("نعم. كل الأسعار المعروضة تشمل ضريبة القيمة المضافة بنسبة 5%. يظهر مبلغ الضريبة في ملخص طلبك قبل الدفع.")] },
      { question: "هل سأدفع أي مبلغ إضافي؟", answer: [text("فقط مقابل الإضافات التي تختارها، مثل ساعات إضافية أو فني إضافي أو مواد أو مهام إضافية. أضفها عبر HourX عند الحجز أو لاحقاً في حجوزاتي. تُحتسب بالأسعار المدرجة وتُدفع عبر HourX فقط.")] },
      { question: "هل يمكنني الحصول على فاتورة ضريبية؟", answer: [text("نعم. تواصل مع الدعم لطلب فاتورة ضريبية لحجز مكتمل.")] },
      { question: "هل لديكم عروض أو رموز قسائم؟", answer: [text("نعم. تظهر العروض الحالية في الصفحة الرئيسية. إذا كان لديك رمز قسيمة، أدخله عند الحجز. يمكن استخدام عرض واحد لكل حجز.")] },
    ],
  },
  {
    title: "الباقات",
    items: [
      { question: "ما باقات HourX؟", answer: [text("تتيح لك الباقات حجز زيارات متعددة أو الجمع بين الخدمات بأسعار مخفّضة.")] },
      { question: "ما الباقات المتاحة؟", answer: [text("نقدّم باقات تنظيف المنزل، والتنظيف العميق، والتنظيف والمكيف، والعناية السنوية بالمكيف، وتنظيف المكيف المنفصل، والطلاء مع التنظيف العميق. راجع موقعنا للخيارات والأسعار.")] },
      { question: "هل تقدّم الباقات خصومات؟", answer: [text("نعم. توفّر الباقات مقارنة بحجز الخدمات بشكل منفصل. تظهر الخصومات أثناء الاختيار.")] },
      { question: "كيف أحجز باقة؟", answer: [text("اختر باقتك وخياراتك، ثم احجز زيارتك الأولى بتحديد التاريخ والوقت وإدخال العنوان والدفع. يمكنك جدولة الزيارات المتبقية لاحقاً من باقاتي.")] },
      { question: "كم مدة صلاحية باقتي؟", answer: [text("تعرض كل باقة صلاحيتها تحت اسم الباقة، مثلاً «للاستخدام خلال 60 يوماً». التفاصيل الكاملة في "), terms("شروط الحجز والباقات"), text("، لذا يرجى مراجعتها قبل الشراء.")] },
      { question: "ماذا تتضمن باقة التنظيف؟", answer: [text("الخدمات والمهام المدرجة فقط. باقات التنظيف الأساسي لا تشمل التنظيف العميق. إزالة مخلفات البناء وتنظيف النوافذ الخارجية العالية مستثناة ما لم يُذكر خلاف ذلك.")] },
      { question: "كم وحدة مكيف تتضمنها الباقة؟", answer: [text("تغطي الباقات وحدات المكيف المحددة في الخيار الذي اخترته فقط. قد تترتب رسوم إضافية على الوحدات الزائدة.")] },
      { question: "هل يمكنني إلغاء زيارة باقة أو إعادة جدولتها؟", answer: [text("لا يمكن إلغاء زيارات الباقة. يمكن إعادة جدولة كل زيارة مرة واحدة، إلى اليوم التالي أو بعده، حسب الأوقات المتاحة.")] },
      { question: "هل يمكنني استرداد زيارات الباقة غير المستخدمة؟", answer: [text("لا. الزيارات غير المستخدمة غير قابلة للاسترداد.")] },
      { question: "هل يمكنني استخدام رمز قسيمة مع باقة؟", answer: [text("نعم. يمكنك إضافة رمز قسيمة عند حجز باقة. أدخله عند الدفع وسيُطبَّق الخصم على سعر الباقة.")] },
      { question: "هل تتجدد الباقات تلقائياً؟", answer: [text("لا. يمكنك شراء باقة جديدة متى احتجت إليها.")] },
    ],
  },
  {
    title: "الدعم والحساب",
    items: [
      { question: "أين تعملون؟", answer: [text("دبي، الإمارات.")] },
      { question: "هل تقدمون خدمات يوم الأحد؟", answer: [text("نعم. الخدمات متاحة 7 أيام في الأسبوع، حسب الأوقات المتاحة.")] },
      { question: "ما ساعات دعم العملاء؟", answer: [text("من الاثنين إلى السبت، 9 صباحاً–6 مساءً. الدعم مغلق يوم الأحد، لكن الخدمات المحجوزة تستمر كما هي.")] },
      { question: "كيف أتواصل مع الدعم؟", answer: [text("راسل support@hourxportal.com أو راسلنا عبر WhatsApp على +971 50 210 0284. يمكنك أيضاً فتح "), whatsapp(), text(" مباشرة.")] },
      { question: "ماذا لو تضرر شيء أثناء الخدمة؟", answer: [text("أبلغ فريق الدعم عن الضرر خلال 24 ساعة من الخدمة. صور الغرض المتضرر إلزامية. إذا كانت لديك صورة للغرض قبل الخدمة، فيرجى إرفاقها أيضاً. بعدها نتحقق من الأمر مع شريك الخدمة ونحل المشكلة.")] },
      {
        question: "كيف أحذف حسابي أو بياناتي؟",
        answer: [text("سجّل الدخول وأرسل طلباً عبر «"), dataDeletion("طلب حذف البيانات"), text("» في إعدادات الحساب أو تذييل الموقع. يمكنك متابعة حالته هناك.")],
      },
      { question: "هل لديكم تطبيق للهاتف؟", answer: [text("نعم. تطبيق HourX متاح الآن على iOS وAndroid. يمكنك تنزيله من App Store أو Google Play.")] },
      {
        question: "كيف تصبح شركتي شريك خدمة؟",
        answer: [text("نتعاون مع شركات الخدمة فقط. راسل partner@hourxportal.com، أو انتقل إلى "), partnerPage("Become a Partner"), text(" على موقعنا واختر Apply Now للتسجيل.")],
      },
    ],
  },
]

export const getFaqGroups = (locale: string): FaqGroup[] => {
  if (locale.startsWith("ar")) return arabicFaqGroups
  return locale.startsWith("zh") ? chineseFaqGroups : englishFaqGroups
}
