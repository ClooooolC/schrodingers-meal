const repo = 'Jiayu-zheng1/EveryDay_Food';
const commit = 'c207385590c1977ac878dd449cfef5a86fad76ce';
const responses = await Promise.all(['public/data/meals.json', 'LICENSE'].map(async file => {
  const response = await fetch(`https://raw.githubusercontent.com/${repo}/${commit}/${file}`);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.text();
}));
const data = JSON.parse(responses[0]);
const list = Array.isArray(data) ? data : data.meals;
if (!responses[1].startsWith('MIT License')) throw new Error('Unexpected license');
console.log(JSON.stringify({ repository: repo, commit, count: list.length, license: 'MIT' }));
const { mkdir, writeFile } = await import('node:fs/promises');
await mkdir(new URL('../data-sources/', import.meta.url), { recursive: true });
await writeFile(new URL('../data-sources/everyday-food.json', import.meta.url), responses[0]);
await writeFile(new URL('../data-sources/everyday-food-license.txt', import.meta.url), responses[1]);
await writeFile(new URL('../data-sources/everyday-food-source.json', import.meta.url), JSON.stringify({ repository: `https://github.com/${repo}`, commit, path: 'public/data/meals.json', retrievedAt: new Date().toISOString(), license: 'MIT' }, null, 2));
