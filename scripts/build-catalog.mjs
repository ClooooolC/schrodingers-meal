import { readFile, writeFile } from 'node:fs/promises';
const source = JSON.parse(await readFile(new URL('../data-sources/everyday-food.json', import.meta.url), 'utf8'));
const sourceMeta = JSON.parse(await readFile(new URL('../data-sources/everyday-food-source.json', import.meta.url), 'utf8'));
const license = await readFile(new URL('../data-sources/everyday-food-license.txt', import.meta.url), 'utf8');
if (!license.startsWith('MIT License') || !license.includes('Jiayu Zheng')) throw new Error('Unexpected catalog license');
const photoManifest = JSON.parse(await readFile(new URL('../data-sources/photos.json', import.meta.url), 'utf8').catch(() => '[]'));
const cuisines = { generic: '家常', chuan: '川菜', xiang: '湘菜', yue: '粤菜', e: '湖北菜', lu: '鲁菜', suzhe: '江浙菜', bei: '北方菜', hui: '徽菜', min: '闽菜', dongbei: '东北菜', dian: '云南菜', shan: '陕西菜', xinjiang: '新疆菜' };
const categoryInfo = {
  rice: ['米饭套餐', '#EDE9DE', '🍚'], noodles: ['面条米粉', '#F1E5D7', '🍜'], pastry: ['饺子面点', '#F0EBDD', '🥟'],
  meat: ['家常荤菜', '#F0E3DB', '🥘'], vegetable: ['蔬菜豆品', '#E6ECDE', '🥬'], seafood: ['水产海鲜', '#E3EBE9', '🐟'],
  soup: ['汤羹炖煲', '#EEE9DF', '🥣'], breakfast: ['粥与早餐', '#F1EDDE', '🍳'], light: ['轻食沙拉', '#E4EBDF', '🥗'],
  world: ['异国料理', '#EBE7EF', '🍝'], snack: ['风味小吃', '#F1E6DA', '🥪'], dessert: ['烘焙甜品', '#F1E5E3', '🍰']
};
function classify(x) {
  const name = x.name;
  if (/粉丝.*(虾|贝|蛏)|蒜蓉.*(虾|贝|蛏)/.test(name)) return 'seafood';
  if (/灌汤包|小笼包|豆包|菜包|叉烧包|奶黄包|流沙包|馍|搅团/.test(name)) return 'pastry';
  if (/四果汤|花生汤|冰糖湘莲|雪衣豆沙|冻梨|鲜花饼|甑糕|镜糕|水晶饼|柿子饼|玛仁糖/.test(name)) return 'dessert';
  if (/沙拉|能量碗|波奇|轻食|藜麦碗/.test(name)) return 'light';
  if (/粥|豆浆|燕麦碗|燕麦杯|隔夜燕麦|豆腐脑|蒸蛋|水煮蛋|茶叶蛋|鸡蛋羹/.test(name)) return 'breakfast';
  if (/蛋糕|曲奇|饼干|布丁|甜甜圈|蛋挞|泡芙|提拉米苏|慕斯|冰淇淋|冰激凌|雪糕|奶昔|双皮奶|糖水|银耳|红豆沙|绿豆沙|西米露|桃胶|龟苓膏|杨枝甘露|雪媚娘|麻薯|司康|吐司|面包|可颂|贝果|肉桂卷|芝士挞/.test(name) || x.category === 'bakery') return 'dessert';
  if (/披萨|比萨|意面|意大利|千层面|汉堡|牛排|芝士焗|奶酪焗|焗饭|寿司|刺身|塔可|墨西哥|冬阴功|韩式|泰式|日式|越南|西班牙|印度|照烧/.test(name)) return 'world';
  if (/米饭|炒饭|盖饭|盖浇饭|拌饭|焖饭|烩饭|煲仔饭|饭团|蛋包饭|抓饭|八宝饭|竹筒饭|鸡饭|卤肉饭|卤饭|肉燥饭|杂粮饭/.test(name)) return 'rice';
  if (/面条|拌面|汤面|炒面(?!筋)|焖面|拉面|刀削面|烩面|炸酱面|担担面|小面|热干面|打卤面|油泼面|臊子面|饸饹|米线|米粉|螺蛳粉|酸辣粉|河粉|牛河|肠粉|凉皮|粉丝|炒粉|烩粉|凉粉|粉条|饵丝|面$/.test(name)) return 'noodles';
  if (/饺|馄饨|云吞|包子|小笼包|生煎|烧卖|烧麦|锅贴|馒头|花卷|发糕|窝头|烧饼|煎饼|手抓饼|葱油饼|肉饼|馅饼|春饼|油饼/.test(name)) return 'pastry';
  if (/汤|羹|煲/.test(name) && !/酸汤鱼|酸汤肥牛/.test(name)) return 'soup';
  if (/臭豆腐|炸串|烤串|章鱼小丸子|关东煮|烤冷面|狼牙土豆|炸鸡|鸡米花|薯条/.test(name)) return 'snack';
  const food = (x.ingredients || []).join(' ');
  if (/鱼|虾|蟹|贝|蚝|蛤|蛏|螺|鲍|鱿|墨鱼|章鱼|海参|龙虾|鳝|鳗/.test(name)) return 'seafood';
  if (/猪|牛|羊|鸡|鸭|鹅|肉|排骨|猪蹄|腊肠|香肠|火腿|培根|里脊|肥肠|肚|肝|腰花|腰子|面肺子|米肠子|熏马肠|兔|鹌鹑|牛蛙|狮子头|蚂蚁上树|可乐鸡翅/.test(name) || /猪肉|牛肉|羊肉|鸡肉|鸭肉|肉末|肉馅|排骨|五花肉|火腿|香肠|培根|肥牛|鸡胸|鸡腿/.test(food)) return 'meat';
  if (x.category === 'snack') return 'snack';
  return 'vegetable';
}
function tagsFor(x) {
  const ingredients = (x.ingredients || []).join(' ');
  const flavors = (x.flavors || []).join(' ');
  const tags = [];
  if (/辣|麻|椒/.test(flavors) || /辣椒|剁椒|小米椒|豆瓣酱|干辣椒|辣油/.test(ingredients)) tags.push('辣');
  if (/虾|蟹|贝|蚝|蛤|蛏|螺|鲍|鱿|墨鱼|章鱼|海参|鱼|鳝|鳗|虾酱|虾皮|虾米|鱼露|蚝油/.test(ingredients)) tags.push('海鲜');
  if (/猪|牛肉|牛排|牛腩|牛腱|牛肚|牛腰|牛肝|牛筋|牛尾|牛骨|羊(?!奶|乳)|马肉|马肠|驴肉|鸡肉|鸭|鹅|肉末|肉馅|排骨|五花肉|火腿|香肠|培根|肥牛|鸡胸|鸡腿|鸡翅|鸡爪|鸡胗|猪油|动物油|高汤|骨汤|肉汤|牛蛙|兔肉/.test(ingredients)) tags.push('肉类');
  if (/蘑菇|香菇|菌|金针菇|杏鲍菇|口蘑|木耳|银耳|茶树菇|猴头菇/.test(ingredients)) tags.push('菌菇');
  if (/鸡蛋|鸭蛋|鹌鹑蛋|蛋液|蛋黄|蛋白|牛奶|酸奶|奶油|黄油|奶酪|芝士|乳酪/.test(ingredients)) tags.push('蛋奶');
  if (!tags.includes('肉类') && !tags.includes('海鲜')) tags.push('素食');
  return tags;
}
const seen = new Set();
const records = [];
const rejected = [];
for (const item of source) {
  if (item.category === 'therapy') { rejected.push({ id: item.id, reason: 'excluded-therapy-category' }); continue; }
  const key = item.name.normalize('NFKC').replace(/\s+/g, '');
  if (seen.has(key)) { rejected.push({ id: item.id, reason: 'duplicate-name' }); continue; }
  if (!Number.isFinite(item.kcal) || item.kcal <= 0 || !Number.isFinite(item.servingSize?.amount) || item.servingSize.amount <= 0 || !Array.isArray(item.ingredients)) { rejected.push({ id: item.id, reason: 'missing-nutrition-or-ingredients' }); continue; }
  const category = classify(item);
  const photo = photoManifest.find(p => p.names.includes(item.name));
  seen.add(key);
  const imageCredit = photo ? { creator: photo.creator || 'HowToCook contributors', title: photo.title, license: photo.license || '', licenseUrl: photo.licenseUrl || (photo.license === 'Unlicense' ? 'https://unlicense.org/' : ''), sourcePage: photo.sourcePage || `${photo.repository}/blob/${photo.commit}/${photo.recipePath}`, changes: '裁切为方图并压缩' } : undefined;
  records.push({ id: 'base-' + item.id, name: item.name, category, cuisine: cuisines[item.cuisine] || '家常', kcal: Math.round(item.kcal), servingGrams: item.servingSize.amount, kcalPer100g: Math.round(item.kcal / item.servingSize.amount * 100), tags: tagsFor(item), ingredients: item.ingredients, image: photo ? photo.localPath : '/assets/bowl-muted.png', imageKind: photo ? 'photo' : 'placeholder', imageCredit, emoji: item.emoji || categoryInfo[category][2], color: categoryInfo[category][1], nutritionQuality: 'estimated', sourceId: item.id, custom: false });
}
const categories = Object.entries(categoryInfo).map(([id, [name, color, emoji]]) => ({ id, name, color, emoji, count: records.filter(x => x.category === id).length }));
const preferredNames = ['番茄炒蛋盖饭', '蛋炒饭', '咖喱鸡肉饭', '照烧鸡腿饭', '黄焖鸡米饭', '卤肉饭', '扬州炒饭', '牛肉炒饭', '番茄鸡蛋面', '葱油拌面', '炸酱面', '兰州牛肉面', '热干面', '担担面', '虾仁云吞', '猪肉白菜饺子', '香菇鸡肉焖饭', '韩式拌饭', '三明治', '牛肉意面', '香煎鸡胸肉沙拉', '蔬菜沙拉', '鸡蛋三明治', '海南鸡饭'];
const starters = preferredNames.map(name => records.find(x => x.name === name)).filter(Boolean);
for (const item of records.filter(x => ['rice', 'noodles', 'pastry', 'light', 'world'].includes(x.category))) { if (starters.length >= 24) break; if (!starters.some(x => x.id === item.id)) starters.push(item); }
const payload = { version: 2, source: { ...sourceMeta, licenseText: license }, upstreamCount: source.length, count: records.length, rejected, categories, starterIds: starters.map(x => x.id), meals: records };
// WeChat require loads JavaScript modules; do not rely on Node's JSON loader.
const serialized = JSON.stringify(payload).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
await writeFile(new URL('../miniprogram/data/catalog.js', import.meta.url), `// Generated by scripts/build-catalog.mjs. Do not edit.\nmodule.exports = ${serialized};\n`);
await writeFile(new URL('../data-sources/import-report.json', import.meta.url), JSON.stringify({ source: sourceMeta, upstreamCount: source.length, importedCount: records.length, photoCount: records.filter(x => x.imageKind === 'photo').length, categories, rejected }, null, 2));
const photoLicense = await readFile(new URL('../data-sources/howtocook-license.txt', import.meta.url), 'utf8');
await writeFile(new URL('../THIRD_PARTY_NOTICES.md', import.meta.url), `# Third-party data and image notices\n\n## EveryDay Food\n\nRepository: ${sourceMeta.repository}\nCommit: ${sourceMeta.commit}\nData: ${sourceMeta.path}\n\nThe catalog adapts names, ingredients, serving sizes and estimated energy. Records are deduplicated and recategorized. No claim of measured nutritional accuracy is made. The original MIT notice is also bundled in miniprogram/data/catalog.js and displayed in the app.\n\n${license}\n\n## HowToCook\n\n${photoManifest.filter(x => x.repository.includes("HowToCook")).length} matching dish photographs are resized from https://github.com/Anduin2017/HowToCook at commit 58c1b9af7900a9489c340bca39ef94a9a62314b1. Exact source paths and local image mappings are recorded in data-sources/photos.json.\n\n${photoLicense}\n\n## Wikimedia Commons photographs\n\nEach photograph below is cropped to a square and compressed. Modified copies remain under the listed source license. Full source metadata is preserved in data-sources/photos.json and photo credits are bundled with each catalog record and displayed in the dish details.\n\n${photoManifest.filter(x => x.repository.includes("commons.wikimedia.org")).map(x => `- ${x.names.join(" / ")}: ${x.title} — ${x.creator}. ${x.license} (${x.licenseUrl}). Source: ${x.sourcePage}.`).join("\n")}\n\n## Public recipe-site photographs\n\n${photoManifest.filter(x => !x.repository.includes("HowToCook") && !x.repository.includes("commons.wikimedia.org")).length} additional photographs are collected from publicly accessible recipe cover images and matched to dish names. Original recipe page, author and image URL are retained per image in data-sources/photos.json and bundled image credits. No blanket open license is asserted for these photographs.\n\n## Original assets\n\nThe mascot artwork is the user-selected image preserved in design/brand/avatar-source.png. The avatar, home illustration and share card are resized exports of that same source. Interface icons and twelve category illustrations are created for this project. The legacy category illustration generator is retained for design reference outside the mini-program package; current missing-photo entries show a neutral no-photo placeholder.\n`);
console.log(JSON.stringify({ count: records.length, photos: records.filter(x => x.imageKind === 'photo').length, starters: starters.map(x => x.name), categories: categories.map(x => [x.name, x.count]) }, null, 2));
