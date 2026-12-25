# إضافة لعبة جديدة إلى منصة الحبايب (Adding a New Game to Al7bayb)

تم تصميم **الحبايب (Al7bayb)** بنظام إضافات مرن (Modular Game Plugin Architecture). عندما تضيف أي لعبة جديدة، ستحصل تلقائياً على:
- كرت اللعبة في الصفحة الرئيسية وتبديلها داخل الغرف
- إنشاء الغرف الخاصة وروابط الدعوة وإعادة الاتصال التلقائي
- واجهة اختيار الوضع والمقاعد والفرق
- **محرر القوانين التلقائي** + القوالب الجاهزة وحفظ القالب المفضل
- لوحة نتائج "سهرة اليوم" والشات والردود السريعة ونظام التراجع والمؤقت والثيمات الأربعة

## الخطوات (3 خطوات فقط)

### 1. إنشاء محرك اللعبة في `packages/shared/src/games/<gameId>/`
أنشئ مجلداً للعبة الجديدة يصدّر كائناً يطبّق الواجهة `GamePlugin` من `packages/shared/src/types/game-plugin.ts`:

- `meta`: بيانات كرت اللعبة (الاسم بالعربي والإنجليزي، الوصف، عدد اللاعبين، `status: 'playable'`)
- `modes`: أوضاع اللعب وعدد اللاعبين وتوزيع الفرق (`seatTeams`)
- `rulesSchema`: مصفوفة قوانين اللعبة (`boolean` أو `select`) وسيتم توليد واجهتها تلقائياً
- `presets`: قوالب قوانين جاهزة
- `createInitialState`, `applyAction`, `sanitizeStateForPlayer`, `getMatchSummary`

### 2. تسجيل اللعبة في السجل المشترك (`packages/shared/src/games/registry.ts`)
أضف سطراً واحداً في `PLAYABLE_GAMES` (وأزلها من `COMING_SOON_GAMES` إن كانت موجودة):

```ts
export const PLAYABLE_GAMES = {
  jackaroo: JackarooPlugin,
  uno: UnoPlugin, // <-- سطر واحد!
};
```

### 3. إنشاء واجهة اللعبة وتسجيلها (`client/src/games/<gameId>/` + `client/src/games/registry.tsx`)
أنشئ مكون React للعبة يستقبل خصائص اللعب (`state`, `viewerPlayerId`, `onAction`, `onUndo`, `onReturnToLobby`, ...) وسجّله في `client/src/games/registry.tsx`:

```ts
export const GAME_COMPONENTS = {
  jackaroo: JackarooGame,
  uno: UnoGame, // <-- سطر واحد!
};
```

وبهذا تصبح لعبتك الجديدة جاهزة للعب أونلاين ومحلياً بنفس الثيمات والغرف!
