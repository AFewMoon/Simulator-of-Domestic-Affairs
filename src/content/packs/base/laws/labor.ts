import type { LawGroupDef } from '../../../schema';
import { P } from '../prefs';

export const LABOR: LawGroupDef = {
  id: 'labor', name: '劳动制度', desc: '决定劳动份额、组织成长与劳动者支持。', icon: 'users', defaultOption: 'tolerate',
  options: [
    {
      id: 'ban', name: '禁止结社', stage: 1, effect: '劳动份额 −10% · 组织成长受抑 · 稳定 +2',
      desc: '禁止工会与罢工，以强制维持生产秩序。',
      prefs: P(-38, -18, 28, -46, -8, -12, 34),
      modifiers: [
        { key: 'labor.wageMod', op: 'add', value: -0.10 },
        { key: 'expression.orgGrowthMod', op: 'add', value: -0.35 },
        { key: 'labor.approvalPenalty', op: 'add', value: 5 },
        { key: 'regime.stabilityBonus', op: 'add', value: 2 }
      ]
    },
    {
      id: 'tolerate', name: '默认容忍', stage: 2, effect: '不改劳动份额；组织温和成长',
      desc: '对新式结社睁一只眼闭一只眼。',
      prefs: P(6, 6, 0, 16, 8, 10, 0),
      modifiers: [{ key: 'labor.orgGrowth', op: 'add', value: 0.04 }]
    },
    {
      id: 'bargaining', name: '集体谈判', stage: 3, effect: '劳动份额 +8% · 组织成长 +0.10',
      desc: '承认工会并建立集体谈判程序。',
      prefs: P(26, 10, -32, 42, 12, 22, -28),
      modifiers: [
        { key: 'labor.wageMod', op: 'add', value: 0.08 },
        { key: 'labor.orgGrowth', op: 'add', value: 0.10 }
      ]
    },
    {
      id: 'factory', name: '工厂法与工会保障', stage: 4, effect: '劳动份额 +14% · 组织成长 +0.12 · 劳动者支持 +8',
      desc: '八小时工作制、安全标准与产业工会获得法律确认。',
      prefs: P(42, 20, -48, 55, 18, 28, -42),
      requirements: { admin: 42 },
      modifiers: [
        { key: 'labor.wageMod', op: 'add', value: 0.14 },
        { key: 'labor.orgGrowth', op: 'add', value: 0.12 },
        { key: 'expression.orgGrowthMod', op: 'add', value: 0.15 },
        { key: 'labor.approvalPenalty', op: 'add', value: -8 }
      ]
    }
  ]
};