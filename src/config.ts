/** 展示内容均为模拟数据；替换这里即可更新个人信息与作品。 */
import goLogo from './assets/images/tech-stack/go.svg'
import ginLogo from './assets/images/tech-stack/gin.svg'
import javascriptLogo from './assets/images/tech-stack/javascript.svg'
import reactLogo from './assets/images/tech-stack/react.svg'
import vueLogo from './assets/images/tech-stack/vue.svg'
import mysqlLogo from './assets/images/tech-stack/mysql.svg'
import redisLogo from './assets/images/tech-stack/redis.svg'
import mongodbLogo from './assets/images/tech-stack/mongodb.svg'
import dockerLogo from './assets/images/tech-stack/docker.svg'
import nginxLogo from './assets/images/tech-stack/nginx.svg'
import gitLogo from './assets/images/tech-stack/git.svg'
import githubActionsLogo from './assets/images/tech-stack/githubactions.svg'
import typescriptLogo from './assets/images/tech-stack/typescript.svg'
import pythonLogo from './assets/images/tech-stack/python.svg'
import nodejsLogo from './assets/images/tech-stack/nodejs.svg'
import tailwindcssLogo from './assets/images/tech-stack/tailwindcss.svg'
import sassLogo from './assets/images/tech-stack/sass.svg'
import viteLogo from './assets/images/tech-stack/vite.svg'
import linuxLogo from './assets/images/tech-stack/linux.svg'
import postgresqlLogo from './assets/images/tech-stack/postgresql.svg'
import kubernetesLogo from './assets/images/tech-stack/kubernetes.svg'
import prometheusLogo from './assets/images/tech-stack/prometheus.svg'
import grafanaLogo from './assets/images/tech-stack/grafana.svg'
import jestLogo from './assets/images/tech-stack/jest.svg'
import bgStripes from './assets/images/bg-stripes.webp'
import bgArcs from './assets/images/bg-arcs.webp'
import bgRounded from './assets/images/bg-rounded.webp'
import bgHexagon from './assets/images/bg-hexagon.webp'
import placeholderTeal from './assets/images/placeholder-teal.webp'

export interface PortfolioItem {
  title: string
  summary: string
  category: string
  year: string
  image: string
  imageAlt: string
  video?: string
  stack?: string[]
  sections?: { heading: string; text: string }[]
  link?: string
}

export const siteConfig = {
  services: [
    {
      id: 'backend',
      title: '后端与系统搭建',
      description:
        '从接口设计到数据建模，用 Go 与 Node.js 搭建稳定、易维护的后端服务。关注清晰的模块边界与可靠的性能，让产品背后的系统经得起迭代。',
      tags: ['Go', 'Node.js', '系统架构'],
      background: bgStripes,
    },
    {
      id: 'web',
      title: '网页与创意开发',
      description:
        '打造有个性的网站与流畅的交互。将视觉、动效和性能一起考虑，让作品在不同设备上都呈现出恰到好处的体验。',
      tags: ['React', 'TypeScript', '交互动效'],
      background: bgArcs,
    },
    {
      id: 'testing',
      title: '测试与系统验证',
      description:
        '用自动化测试与系统验证为质量兜底。从单元测试到端到端流程，把关键路径覆盖清楚，让每次变更都能被及时发现问题、安心交付。',
      tags: ['自动化测试', '质量保障', '端到端验证'],
      background: bgRounded,
    },
    {
      id: 'ops',
      title: '运维与服务稳定',
      description:
        '关注服务上线后的稳定运行。通过监控告警、日志追踪与容量规划，让问题被更早发现、更快定位，保证系统持续可靠地对外提供服务。',
      tags: ['监控告警', '可观测性', '持续交付'],
      background: bgHexagon,
    },
  ],
  technologies: [
    { name: 'Go', logo: goLogo, color: '#00ADD8' },
    { name: 'Gin', logo: ginLogo, color: '#008ECF' },
    { name: 'TypeScript', logo: typescriptLogo, color: '#3178C6' },
    { name: 'JavaScript', logo: javascriptLogo, color: '#F7DF1E' },
    { name: 'Python', logo: pythonLogo, color: '#3776AB' },
    { name: 'React', logo: reactLogo, color: '#61DAFB' },
    { name: 'Vue', logo: vueLogo, color: '#4FC08D' },
    { name: 'Node.js', logo: nodejsLogo, color: '#5FA04E' },
    { name: 'Tailwind CSS', logo: tailwindcssLogo, color: '#06B6D4' },
    { name: 'Sass', logo: sassLogo, color: '#CC6699' },
    { name: 'Vite', logo: viteLogo, color: '#646CFF' },
    { name: 'Linux', logo: linuxLogo, color: '#FCC624' },
    { name: 'MySQL', logo: mysqlLogo, color: '#4479A1' },
    { name: 'PostgreSQL', logo: postgresqlLogo, color: '#4169E1' },
    { name: 'Redis', logo: redisLogo, color: '#FF4438' },
    { name: 'MongoDB', logo: mongodbLogo, color: '#47A248' },
    { name: 'Docker', logo: dockerLogo, color: '#2496ED' },
    { name: 'Kubernetes', logo: kubernetesLogo, color: '#326CE5' },
    { name: 'Nginx', logo: nginxLogo, color: '#009639' },
    { name: 'Git', logo: gitLogo, color: '#F05032' },
    { name: 'CI/CD', logo: githubActionsLogo, color: '#2088FF' },
    { name: 'Prometheus', logo: prometheusLogo, color: '#E6522C' },
    { name: 'Grafana', logo: grafanaLogo, color: '#F46800' },
    { name: 'Jest', logo: jestLogo, color: '#C21325' },
  ],
  /** 个人感想与名言。 */
  testimonials: {
    title: 'Thoughts & Quotes',
    items: [
      {
        client: '乔布斯',
        quote: '求知若饥，虚心若愚。保持好奇，勇于尝试，不害怕从零开始。把时间花在真正重要的事情上，认真打磨每一个细节，让作品自己说话，也让过程本身成为持续的成长。',
      },
      {
        client: '艾伦·图灵',
        quote: '我们只能看到前方很短的一段路，但那里已经有许多事情值得去做。面对未知不必焦虑，把眼前的问题想清楚、做扎实，保持耐心与诚实，答案往往会在前进的路上慢慢浮现。',
      },
      {
        client: '圣埃克苏佩里',
        quote: '完美不是无可增加，而是无可删减。设计如此，代码也如此：当每一个元素都有存在的理由，复杂就会被收敛成清晰，界面会安静下来，剩下的只是恰到好处的表达与秩序。',
      },
      {
        client: 'NaiLuo',
        quote: '好的工程实现，应该让用户感受不到复杂性。把困难留在系统内部，把简单留给使用者，这既是对技术的尊重，也是对每一个真实使用场景的认真回应，让产品经得起时间与迭代。',
      },
      {
        client: 'NaiLuo',
        quote: '慢下来，多观察，让每一个细节服务于真正使用它的人。灵感常常藏在日常里，保持记录与思考，把感受到的东西一点点带回作品之中，让技术之外也保留一点自己的表达。',
      },
    ],
  },
  projects: [
    {
      title: '青禾',
      summary: '让日常财务管理，成为一件轻松的事。',
      category: '数字产品',
      year: '2026',
      image: placeholderTeal,
      imageAlt: '薄荷绿色场景中的手机财务应用与银行卡',
      link: 'https://github.com',
    },
    {
      title: '栖居',
      summary: '连接空间与生活，重新想象理想的居所。',
      category: '品牌网站',
      year: '2026',
      image: placeholderTeal,
      imageAlt: '水面与树木环绕的现代住宅',
      link: 'https://github.com',
    },
    {
      title: '流光',
      summary: '把分散的数据，变成清晰的业务洞察。',
      category: '数据平台',
      year: '2025',
      image: placeholderTeal,
      imageAlt: '紫色场景中展示数据分析界面的笔记本电脑',
      link: 'https://github.com',
    },
    {
      title: '拾光',
      summary: '为每一个值得留下的想法，找到自己的位置。',
      category: '效率工具',
      year: '2025',
      image: placeholderTeal,
      imageAlt: '磨砂玻璃、绿色符号与笔记本组成的效率工具视觉',
      link: 'https://github.com',
    },
  ] satisfies PortfolioItem[],
  articles: [
    {
      title: '让交互自然一点',
      summary: '动效如何帮助理解，而不只是装饰。',
      category: '设计与开发',
      year: '2026.12',
      image: placeholderTeal,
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
      image: placeholderTeal,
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
      image: placeholderTeal,
      imageAlt: '白色拱门中的青绿色泳池与阳光',
      sections: [
        { heading: '设计不只发生在屏幕上', text: '建筑里的比例、阳光下的影子、书页上的留白，都在提醒我观察。它们没有直接给出答案，却经常改变我看待一个问题的方式。' },
        { heading: '保持记录的习惯', text: '照片、短句和随手画下的草图，是我保存灵感的方式。把这些日常感受慢慢带回作品，让技术之外也有一点自己的表达。' },
      ],
    },
  ] satisfies PortfolioItem[],
  socialLinks: [
    { label: 'GitHub', url: 'https://github.com' },
    { label: '掘金', url: 'https://juejin.cn' },
    { label: '即刻', url: 'https://web.okjike.com' },
  ],
}
