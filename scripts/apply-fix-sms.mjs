import fs from 'node:fs';

const patch = (file, pairs) => {
  if (!fs.existsSync(file)) return;
  let content = fs.readFileSync(file, 'utf8');
  for (const [oldStr, newStr] of pairs) content = content.replaceAll(oldStr, newStr);
  fs.writeFileSync(file, content);
};

// ۱. اطمینان از تشخیص صحیح پل اندروید و ارسال مستقیم پیامک
patch('src/utils/mobileSms.ts', [
  ['ClubManAndroid', 'GodClubAndroid'],
  ["preferredMode = 'composer'", "preferredMode = 'direct-android'"],
  ["if (preferredMode !== 'direct-android')", "if (preferredMode === 'composer')"],
]);

// ۲. اطمینان از ارسال مستقیم پیامک در صفحه توزیع نقش و سفارش باریستا
patch('src/components/screens/ModeratorReadyScreen.tsx', [
  ['message: buildRoleMessageText(item),', "message: buildRoleMessageText(item), preferredMode: 'direct-android',"],
]);

patch('src/components/screens/HomeScreen.tsx', [
  ['message: baristaOrderMessage,', "message: baristaOrderMessage, preferredMode: 'direct-android',"],
]);
