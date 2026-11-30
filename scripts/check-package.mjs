import { packageReport } from './package-assets.mjs';

const report = await packageReport();
console.log(JSON.stringify(report, null, 2));
if (report.sourceBytes >= report.sourceBudgetBytes) throw new Error('Source package exceeds the 1.5 MB project budget.');
if (report.unusedImages.length) throw new Error('Remove unused image assets before upload.');
if (report.mediaBytes > report.mediaAdviceBytes) {
  console.log('Advisory: local media totals more than 200 KB. Dish photos remain offline; CDN delivery can address this recommendation later.');
}
console.log('Package checks passed. Confirm compiled size in WeChat DevTools before upload.');
