/**
 * 角色立绘资源（Anima 本地生成，原神风格原创角色；WebP 压缩后上传平台托管）。
 * 键与群体 id 一一对应，另有 narrator（书记官）用于报告与帮助界面。
 * 留空或加载失败时界面自动回退到内联 SVG 剪影，不影响离线单文件运行。
 */
export const PORTRAIT_URLS: Record<string, string> = {
  farmLaborers: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/Jel5buFpioaB7vxPwy1c26ffnse',
  peasants: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/DtS1bZq7HolJhAxlskxcmTosnde',
  landlords: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/FMTebEbRzobibwxOiIictT6Mn0g',
  workers: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/QLdpb06ZuooRSNxtTUgcE8gMnVB',
  pettyBourgeois: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/XtLpbr4UHoMWiIxgXnHcNz1SnMb',
  intellectuals: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/NHZ9bpKxgocbjmxthwUcAdUIndg',
  capitalists: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/DNvKbxiwOoB7r9xqd8fcu4cKnkb',
  narrator: 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/SNSEbB62voGF10x1wARcgvR7nAb'
};

export const PORTRAIT_NAMES: Record<string, string> = {
  farmLaborers: '雇农',
  peasants: '自耕农',
  landlords: '地主',
  workers: '工人',
  pettyBourgeois: '小市民',
  intellectuals: '知识分子',
  capitalists: '资本家',
  narrator: '书记官·澜音'
};