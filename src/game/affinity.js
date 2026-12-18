// 角色专长：符合她特点的武器（按攻击方式或系列）伤害加成。按特点 build 事半功倍。
export const CHAR_AFFINITY = {
  // 鲸鱼娘：范围清场。波纹、流星、回旋，以及音频 / 存储系列
  whale: { types: ['ring', 'meteor', 'boomer'], tags: ['audio', 'storage'], bonus: 0.35, text: '范围武器（波纹、流星、回旋）和音频、存储系列伤害 +35%' },
  // Claude 娘：控场。光束、扇形，以及散热 / 显示系列（定格、减速）
  claude: { types: ['beam', 'spread'], tags: ['cooling', 'display'], bonus: 0.25, text: '光束、扇形武器和散热、显示系列伤害 +25%' },
  // 龙娘：召唤。炮台、机器人、环绕物，以及云系列
  gpt: { types: ['turret', 'drone', 'orbit'], tags: ['cloud'], bonus: 0.45, text: '炮台、机器人、环绕物和云系列伤害 +45%' },
  // Gemini 娘：弹幕。分身能复制的飞行物：子弹、连发、连锁闪电
  gemini: { types: ['shot', 'burst', 'chain'], tags: ['net'], bonus: 0.1, text: '子弹、连发、闪电武器和网络系列伤害 +10%' },
};
