/** 展示内容均为模拟数据；替换这里即可更新个人信息与作品。 */
export interface PortfolioItem {
  title: string
  summary: string
  category: string
  year: string
  image: string
  imageAlt: string
  video?: string
  stack?: string[]
  sections: { heading: string; text: string }[]
  link?: string
}

/** 图片由同一生成服务提供，完整提示词便于替换作品视觉。 */
function artwork(prompt: string, size = 'portrait_4_3') {
  return `https://copilot-cn.bytedance.net/api/ide/v1/text_to_image?prompt=${encodeURIComponent(prompt)}&image_size=${size}`
}

export const siteConfig = {
  name: '林序',
  role: '软件工程师 · 创意开发',
  description: '林序的个人作品集。专注于软件工程、产品体验与创意开发，让想法落地，让体验出彩。',
  location: '中国，杭州',
  email: 'hello@linxu.dev',
  available: true,
  availability: '开放有趣的项目合作',
  hero: {
    title: ['Humans Steer,', 'Agents Execute'],
    description: '你好，我是林序。用清晰的设计与扎实的代码，\n把复杂的想法，变成简单、好用的数字产品。',
    image: artwork(
      'A premium editorial photograph for a creative software engineer portfolio website, monumental fluid teal green chrome ribbon sculpture twisting into a continuous knot, polished reflective metal, deep emerald green background, soft volumetric studio lighting, dramatic highlights, sophisticated contemporary 3D art direction, tactile materials, clean composition, high detail, cinematic widescreen, no text, no logos, no watermark',
      'landscape_16_9',
    ),
    imageAlt: '青绿色金属丝带构成的流动雕塑',
    video: '/videos/hero.mp4',
    mediaTitle: ['代码之外，', '还有想象力。'],
    mediaDescription: '探索技术与设计的交汇处，\n让每一次交互都恰到好处。',
  },
  introduction:
    '我是一名喜欢设计的工程师，专注于后端架构与交互体验。从一个灵感到一个可靠的产品，我关注每个细节，也享受把事情做好的过程。',
  services: [
    {
      id: 'product',
      title: '产品设计与体验',
      description:
        '从真实的问题出发，梳理用户路径、搭建信息结构，让复杂的业务变得清晰。把想法变成可以感知、可以使用的产品体验。',
      tags: ['产品思考', '交互设计', '界面实现'],
    },
    {
      id: 'web',
      title: '网站与创意开发',
      description:
        '打造有个性的网站与流畅的交互。将视觉、动效和性能一起考虑，让作品在不同设备上都呈现出恰到好处的体验。',
      tags: ['React', 'TypeScript', '交互动效'],
    },
    {
      id: 'backend',
      title: '后端与系统架构',
      description:
        '用 Go 与 Node.js 构建稳定、易维护的服务。从接口设计到数据建模，再到性能优化，让产品背后的系统同样可靠。',
      tags: ['Go', 'Node.js', '系统架构'],
    },
    {
      id: 'collaboration',
      title: '从想法到上线',
      description:
        '把设计与开发连接起来。从早期原型到上线迭代，用简洁的实现解决真正的问题，与团队一起把好的想法交付出来。',
      tags: ['快速原型', '全栈开发', '持续迭代'],
    },
  ],
  technologies: ['Go', 'Node.js', 'React', 'TypeScript', 'PostgreSQL', 'Docker'],
  /** 客户评价为模拟内容，与作品集中的模拟项目对应。 */
  testimonials: {
    title: 'Trusted by our clients',
    items: [
      {
        client: '青禾',
        quote: '从产品原型到最终上线，每一个细节都经过了认真打磨。复杂的财务流程被梳理得清晰易懂，界面与后端服务配合得非常顺畅。整个合作过程中，沟通直接、反馈及时，最终交付的体验超出了我们的预期。',
      },
      {
        client: '栖居',
        quote: '我们希望网站能够传递建筑与空间的气质，而不只是展示项目。最终的作品把影像、留白与动效结合得恰到好处，在不同设备上都保持了舒服的阅读节奏，也让工作室有了更清晰的数字形象。',
      },
      {
        client: '流光',
        quote: '他能够快速理解业务，把分散的数据和复杂的需求整理成简单、可靠的产品。数据平台的响应速度、交互细节和可维护性都得到了明显提升。更难得的是，每一个工程选择都会回到真实的使用场景。',
      },
      {
        client: '拾光',
        quote: '整个开发过程中，他始终认真对待我们的想法，并主动提出更清晰的实现方案。从早期原型到上线后的调整，设计与技术没有脱节。细腻的交互、稳定的服务和及时的响应，让这次合作非常安心。',
      },
      {
        client: '共创团队',
        quote: '这次合作让我们看到了设计思考与工程能力结合的价值。他不仅能把想法实现出来，也会持续追问体验是否足够简单、实现是否足够可靠。最终交付的是一个真正好用、能够继续成长的产品。',
      },
    ],
  },
  projects: [
    {
      title: '青禾',
      summary: '让日常财务管理，成为一件轻松的事。',
      category: '数字产品',
      year: '2026',
      image: artwork(
        'Premium product design case study cover, two modern smartphones and one small matte jade green bank card arranged diagonally on a pale mint green architectural pedestal, phones display a beautifully designed minimalist teal mobile finance application with abstract charts and clean white user interface, sculptural composition, realistic soft studio lighting, subtle shadows, sophisticated fintech branding, editorial 3D product photography, portrait composition, no readable text, no logos, no watermark',
      ),
      imageAlt: '薄荷绿色场景中的手机财务应用与银行卡',
      video: '/videos/project-qinghe.mp4',
      stack: ['Go', 'React', 'PostgreSQL'],
      sections: [
        { heading: '让记录更简单', text: '青禾是一款个人财务管理产品。我希望它能帮助用户了解钱花在哪里，同时减少手动记账的负担。围绕记录、分类与回顾，重新设计了整个使用流程。' },
        { heading: '从界面到服务', text: '使用 React 构建前端交互，以 Go 实现账目与统计服务，使用 PostgreSQL 管理数据。将复杂的分析过程转化为直观的图表，让用户在几秒内看到真正重要的信息。' },
        { heading: '我负责的部分', text: '产品原型、界面实现、服务设计与交互开发。这个项目让我更加确信，好的工程实现应该让用户感受不到复杂性。' },
      ],
      link: 'https://github.com',
    },
    {
      title: '栖居',
      summary: '连接空间与生活，重新想象理想的居所。',
      category: '品牌网站',
      year: '2026',
      image: artwork(
        'High end architecture portfolio photograph, a modern minimalist house built of pale limestone and glass standing beside a still turquoise reflecting pool, one sculptural olive tree, soft blue green sky, warm sunlight on facade, architectural digest quality, serene sophisticated residential architecture, realistic photography, carefully framed portrait composition, no people, no text, no watermark',
      ),
      imageAlt: '水面与树木环绕的现代住宅',
      video: '/videos/project-qiju.mp4',
      stack: ['React', 'TypeScript', 'GSAP'],
      sections: [
        { heading: '给空间一个故事', text: '为独立建筑工作室设计一个强调空间、光线与材质的网站。以大幅影像和轻盈的滚动节奏，让访客先感受到建筑，再了解项目背后的故事。' },
        { heading: '安静的交互', text: '将滚动、图片揭示与页面留白结合，控制动效的强度。兼顾键盘操作、移动端阅读与加载速度，让视觉体验建立在可靠的实现之上。' },
        { heading: '我负责的部分', text: '视觉方向、响应式页面与动效开发。从桌面到手机，保持同样清晰的叙事与舒服的阅读节奏。' },
      ],
    },
    {
      title: '流光',
      summary: '把分散的数据，变成清晰的业务洞察。',
      category: '数据平台',
      year: '2025',
      image: artwork(
        'Premium digital analytics product presentation, a sleek silver laptop floating above a deep violet lavender reflective plinth, screen shows an elegant dark navy analytics dashboard with luminous turquoise line charts, clean modular panels and subtle purple graphs, rich lavender studio backdrop, soft directional lighting, beautiful realistic material details, creative technology editorial photography, portrait composition, no readable text, no logos, no watermark',
      ),
      imageAlt: '紫色场景中展示数据分析界面的笔记本电脑',
      video: '/videos/project-liuguang.mp4',
      stack: ['Node.js', 'React', 'Redis'],
      sections: [
        { heading: '从数据到决策', text: '流光是一个聚合多来源业务数据的分析工作台。通过统一的指标与清晰的可视化，让团队把时间用在理解业务，而不是反复整理数据。' },
        { heading: '更快，也更清楚', text: '使用 Node.js 构建聚合服务，通过缓存与异步任务处理降低查询等待时间。前端支持指标筛选与趋势对比，并将加载与空数据状态纳入完整的交互设计。' },
        { heading: '我负责的部分', text: '接口架构、数据聚合、前端工作台与性能优化。这个项目的重点，是在复杂的信息里找到简单的表达。' },
      ],
      link: 'https://github.com',
    },
    {
      title: '拾光',
      summary: '为每一个值得留下的想法，找到自己的位置。',
      category: '效率工具',
      year: '2025',
      image: artwork(
        'Premium minimalist productivity application branding still life, a large translucent frosted glass rounded square with an emerald green sculptural asterisk inside, beside a pale mint notebook and small white smooth pebble, light sage green studio backdrop, tactile clean materials, soft shadows, modern elegant product design, high detail photorealistic 3D editorial render, portrait composition, no text, no logos, no watermark',
      ),
      imageAlt: '磨砂玻璃、绿色符号与笔记本组成的效率工具视觉',
      video: '/videos/project-shiguang.mp4',
      stack: ['TypeScript', 'React', 'SQLite'],
      sections: [
        { heading: '给灵感留一点空间', text: '拾光是一款轻量的个人知识整理工具。让随手记下的想法可以被找到、被连接，逐渐成为自己的知识体系。' },
        { heading: '专注于写下与找回', text: '围绕快速记录、标签整理与全文搜索构建核心体验。减少界面噪声，保留清晰的层级，让工具安静地服务于思考。' },
        { heading: '我负责的部分', text: '产品设计、编辑器交互、数据存储与检索。用尽量少的步骤，连接记录与回顾。' },
      ],
    },
  ] satisfies PortfolioItem[],
  about: {
    title: ['认真写代码，', '也认真感受生活。'],
    description:
      '我相信，技术的价值在于让生活变得更好。\n除了开发，我也喜欢摄影、建筑和那些有意思的小细节。它们让我学会观察，也让我在写代码时，多想一步。',
    values: [
      { value: '5+', label: '年开发经验' },
      { value: '20+', label: '个项目实践' },
      { value: '全栈', label: '从产品到工程' },
      { value: '始终', label: '保持好奇与热爱' },
    ],
  },
  articles: [
    {
      title: '让交互自然一点',
      summary: '动效如何帮助理解，而不只是装饰。',
      category: '设计与开发',
      year: '2026.12',
      image: artwork(
        'Artistic macro photograph of a single flowing mint green silk ribbon suspended in a pale sage studio, graceful fluid curve, light passing through translucent fabric, minimal refined editorial art direction, soft natural shadow, sophisticated contemporary design magazine cover, no text, no watermark',
        'landscape_4_3',
      ),
      imageAlt: '轻盈流动的薄荷绿色丝带',
      sections: [
        { heading: '先理解变化，再设计动效', text: '一个好的动效应该回答问题：发生了什么，内容从哪里来，接下来可以做什么。只要变化足够清楚，动画往往不需要复杂。' },
        { heading: '把节奏留给内容', text: '我更喜欢把动效集中在真正需要强调的时刻。按钮反馈可以轻巧，内容切换可以流畅，阅读时则应该让界面安静下来。' },
      ],
    },
    {
      title: '复杂系统的简单表达',
      summary: '关于接口、边界，以及可维护的代码。',
      category: '工程思考',
      year: '2026.11',
      image: artwork(
        'Minimal conceptual architectural sculpture, pale ivory interlocking rectangular blocks creating one precise staircase and a circular opening, one teal green sphere resting in the opening, clean pale gray green studio, realistic clay and stone texture, elegant soft lighting, high end design editorial photography, no text, no watermark',
        'landscape_4_3',
      ),
      imageAlt: '规则几何结构与一枚青绿色球体',
      sections: [
        { heading: '清晰的边界胜过聪明的实现', text: '我更关注模块之间如何沟通，而不只是某一段代码是否优雅。明确输入、输出与职责，往往能让复杂的系统更容易理解，也更容易迭代。' },
        { heading: '让未来的自己读得懂', text: '命名、注释与接口应该一起解释意图。比起为可能出现的问题提前建立抽象，我更愿意先把今天的问题用简单的方式解决。' },
      ],
    },
    {
      title: '在日常里寻找灵感',
      summary: '观察、记录，再把感受带回作品。',
      category: '生活与灵感',
      year: '2026.10',
      image: artwork(
        'Quiet editorial architectural photograph of a turquoise swimming pool seen through a smooth curved white concrete arch, Mediterranean minimalist courtyard, sunlight and beautiful crisp shadows, small patch of blue sky, serene intentional framing, soft teal and warm white palette, high end travel magazine photography, no people, no text, no watermark',
        'landscape_4_3',
      ),
      imageAlt: '白色拱门中的青绿色泳池与阳光',
      sections: [
        { heading: '设计不只发生在屏幕上', text: '建筑里的比例、阳光下的影子、书页上的留白，都在提醒我观察。它们没有直接给出答案，却经常改变我看待一个问题的方式。' },
        { heading: '保持记录的习惯', text: '照片、短句和随手画下的草图，是我保存灵感的方式。把这些日常感受慢慢带回作品，让技术之外也有一点自己的表达。' },
      ],
    },
  ] satisfies PortfolioItem[],
  contact: {
    title: ['一起做点', '不一样的。'],
    description: '一个新的想法，一个需要解决的问题，\n或者只是打个招呼。都欢迎。',
    button: '聊聊你的想法',
  },
  socialLinks: [
    { label: 'GitHub', url: 'https://github.com' },
    { label: '掘金', url: 'https://juejin.cn' },
    { label: '即刻', url: 'https://web.okjike.com' },
  ],
}
