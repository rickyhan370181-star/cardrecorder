import type { BusinessCardInput, ExhibitionInput, NoteInput } from './firebase';

export const HERO_BANNER_PATH = '/src/assets/images/expo_hall_hero_1798103391901.jpg';

export interface SampleSeedExhibition {
  key: string;
  data: ExhibitionInput;
}

export interface SampleSeedCard {
  exhibitionKey: string;
  data: Omit<BusinessCardInput, 'exhibitionId'>;
  notes: NoteInput[];
}

export const SAMPLE_EXHIBITIONS: SampleSeedExhibition[] = [
  {
    key: 'canton_2026',
    data: {
      name: '2026 春季广交会 · 智能制造馆',
      location: '广州 · 琶洲会展中心',
      startDate: '2026-04-15',
      endDate: '2026-04-19',
      boothNumber: '4.2馆 B18',
      notes: '主推新一代模块化工业传感器与高防护储能接插件，重点对接华南与华东装备制造采购商。',
    },
  },
  {
    key: 'energy_2026',
    data: {
      name: '2026 上海国际新能源与储能展',
      location: '上海 · 国家会展中心',
      startDate: '2026-06-18',
      endDate: '2026-06-20',
      boothNumber: '3号馆 240展位',
      notes: '聚焦工商业储能分销商与工程总包集成商，重点推进高电压认证版本合作。',
    },
  },
];

export const SAMPLE_CARDS: SampleSeedCard[] = [
  {
    exhibitionKey: 'canton_2026',
    data: {
      name: '陈志远',
      company: '联科智造工业解决方案有限公司',
      title: '供应链采购总监',
      phone: '138 2310 8842',
      email: 'chenzy@lianke-zhizao.cn',
      wechat: 'chenzy_supply',
      website: 'www.lianke-zhizao.cn',
      countryRegion: '广东 · 深圳',
      boothNumber: '4.2馆 B18（我方展位）',
      category: 'buyer',
      intentLevel: 'A',
      followUpStatus: 'quoting',
      nextFollowUpDate: '2026-12-26',
      conversationSummary:
        '对高防护工业快插系列非常认可，目前原有供应商交期长达 6 周。计划一季度先试单 5,000 套，要求提供安全认证副本及阶梯报价单，已约定周四视频核对封装尺寸。',
      tags: ['高防护快插', '年采5万套', '交期敏感', '决策人'],
      cardFrontPhotoRef: '/src/assets/images/sample_card_front_1_1798103393131.jpg',
      cardBackPhotoRef: '',
      groupPhotoRefs: ['/src/assets/images/sample_group_photo_1_1798103391072.jpg'],
    },
    notes: [
      {
        scenario: 'booth',
        content: '带队两位硬件工程师在展位详细拆解了新款锁扣结构，现场索取了 2026 版纸质画册并合影留念。',
        highlights: ['明确询价', '决策人本人', '关注交期'],
      },
      {
        scenario: 'followup',
        content: '已将完整选型手册与三维结构图纸发至邮箱，对方回复下周安排打样评审。',
        highlights: ['需寄样品'],
      },
    ],
  },
  {
    exhibitionKey: 'energy_2026',
    data: {
      name: '苏明海',
      company: '绿能汇储科技股份有限公司',
      title: '战略采购副总裁',
      phone: '139 0218 7730',
      email: 'sumh@lvnenghuichu.cn',
      wechat: 'sumh_energy',
      website: 'www.lvnenghuichu.cn',
      countryRegion: '上海 · 浦东',
      boothNumber: '3号馆 112展位',
      category: 'distributor',
      intentLevel: 'A',
      followUpStatus: 'sent_sample',
      nextFollowUpDate: '2026-12-25',
      conversationSummary:
        '华东区域核心清洁能源分销商，覆盖 40 余家安装商渠道。希望代理我司户用储能高压线束，要求 1500 伏直流认证且支持中性包装与本地仓备货。',
      tags: ['区域总代意向', '储能高压线束', '中性包装'],
      cardFrontPhotoRef: '/src/assets/images/sample_card_front_2_1798103391762.jpg',
      cardBackPhotoRef: '',
      groupPhotoRefs: ['/src/assets/images/sample_group_photo_2_1798103389747.jpg'],
    },
    notes: [
      {
        scenario: 'booth',
        content: '与苏总及团队两位项目经理在展台前交流 35 分钟，重点对比了同类产品价格与质保年限。',
        highlights: ['贴牌定制需求', '竞品替换', '年度采购计划'],
      },
    ],
  },
  {
    exhibitionKey: 'canton_2026',
    data: {
      name: '林婉清',
      company: '华东精密自动化设备股份',
      title: '研发部经理',
      phone: '139 1820 4419',
      email: 'linwq@huadong-auto.cn',
      wechat: 'linwq_auto',
      website: 'www.huadong-auto.cn',
      countryRegion: '江苏 · 苏州',
      boothNumber: '3.1馆 C05',
      category: 'buyer',
      intentLevel: 'B',
      followUpStatus: 'pending',
      nextFollowUpDate: '2026-12-24',
      conversationSummary:
        '正在评估新产线的视觉传感器供电模组，对耐油耐弯折线缆寿命指标关注度高，需寄送 3 组工程样件做 500 万次拖链测试。',
      tags: ['拖链测试', '工程样件', '自动化产线'],
      cardFrontPhotoRef: '/src/assets/images/sample_card_front_1_1798103393131.jpg',
      cardBackPhotoRef: '',
      groupPhotoRefs: [],
    },
    notes: [
      {
        scenario: 'booth',
        content: '留下了苏州研发中心收件地址，表示测试周期约两周，通过后纳入明年新机型物料清单。',
        highlights: ['需寄样品'],
      },
    ],
  },
  {
    exhibitionKey: 'energy_2026',
    data: {
      name: '赵景辉',
      company: '海川新能源工程总包有限公司',
      title: '运营总监',
      phone: '137 5508 8291',
      email: 'zhaojh@haichuan-power.cn',
      wechat: 'zhaojh_power',
      website: 'www.haichuan-power.cn',
      countryRegion: '浙江 · 杭州',
      boothNumber: '3号馆 240展位',
      category: 'partner',
      intentLevel: 'B',
      followUpStatus: 'sent_info',
      nextFollowUpDate: '2026-12-29',
      conversationSummary:
        '光伏电站工程总包商，三季度有大型地面电站项目，对高温户外防水汇流方案感兴趣，已发送完整中文案例白皮书。',
      tags: ['工程总包', '大型电站项目', '防水汇流'],
      cardFrontPhotoRef: '',
      cardBackPhotoRef: '',
      groupPhotoRefs: ['/src/assets/images/sample_group_photo_2_1798103389747.jpg'],
    },
    notes: [],
  },
  {
    exhibitionKey: 'canton_2026',
    data: {
      name: '周明轩',
      company: '智造前沿工业传媒',
      title: '主编 / 展会专栏负责人',
      phone: '135 0119 6620',
      email: 'zhoumx@zhizao-media.cn',
      wechat: 'zmx_media',
      website: 'www.zhizao-media.cn',
      countryRegion: '上海 · 静安',
      boothNumber: '新闻中心二楼',
      category: 'media',
      intentLevel: 'C',
      followUpStatus: 'closed',
      nextFollowUpDate: '',
      conversationSummary:
        '邀请我司新品参与《2026 工业连接技术年度盘点》专题报道，已完成展位专访素材交付。',
      tags: ['媒体专访', '品牌曝光'],
      cardFrontPhotoRef: '',
      cardBackPhotoRef: '',
      groupPhotoRefs: [],
    },
    notes: [],
  },
];
