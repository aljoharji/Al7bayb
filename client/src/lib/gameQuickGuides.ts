import type { LocalizedText } from '@al7bayb/shared';

export const GAME_QUICK_GUIDES: Record<string, LocalizedText[]> = {
  'three-in-five': [
    {
      ar: 'يُطرح تحدٍ يطلب من اللاعب النشط تسمية 3 أشياء تنتمي لفئة معينة خلال 5 ثوانٍ فقط.',
      en: 'A challenge asks the active player to name 3 items in a category within just 5 seconds.',
    },
    {
      ar: 'بعد انتهاء المؤقت (أو إيقافه)، يحكم الجميع: «نجا ✅» ليستمر، أو «خرج ❌» ليُستبعد.',
      en: 'When the timer ends (or stops), the group judges: Survived ✅ to stay in, or Eliminated ❌ to go out.',
    },
    {
      ar: 'تستمر الأدوار بالترتيب حتى يتبقى لاعب واحد فقط ليُعلن فائزاً!',
      en: 'Turns continue until only one survivor remains to be crowned the winner!',
    },
  ],
  dixit: [
    {
      ar: 'يختار الراوي بطاقة فنية ويعطي تلميحاً (كلمة، جملة، شطر شعر، أو صوتاً)، ثم يختار البقية سراً بطاقة تناسب الوصف.',
      en: 'The Storyteller picks a surreal card and gives a clue; others secretly submit a matching card.',
    },
    {
      ar: 'تُخلط البطاقات وتُعرض مرقمة (1، 2، 3...) ليصوّت الجميع سراً لبطاقة الراوي دون التصويت لبطاقاتهم.',
      en: 'Cards are shuffled and numbered (1, 2, 3...) for secret voting — you cannot vote for your own card.',
    },
    {
      ar: 'إذا خمّنها البعض فقط يكسب الراوي والمخمنون +3، وإذا خمّنها الكل أو لا أحد يكسب البقية +2، مع +1 عن كل صوت لبطاقتك حتى 30 نقطة!',
      en: 'If some guess it: Storyteller & guessers +3. All/none: others +2. Plus +1 per decoy vote on your card up to 30 pts!',
    },
  ],
  'thirty-seconds': [
    {
      ar: 'يُطرح سؤال تعديد (كم تقدر تعدّد بـ 30 ثانية؟) ويتزايد اللاعبون أو الفريقان شفهياً على أعلى رقم.',
      en: 'A prompt appears ("How many can you name in 30s?") and players/teams bid out loud.',
    },
    {
      ar: 'يختار قائد الغرفة "من المزاود" والعدد المطلوب ويضغط ابدأ التحدي لتنطلق الـ 30 ثانية!',
      en: 'The host picks the highest bidder & target number, then starts the 30s countdown!',
    },
    {
      ar: 'كل 10 إجابات = نقطة (1–19 = 1، 20–29 = 2، 30+ = 3). إذا نجح يكسب النقاط، وإذا فشل تذهب للخصم!',
      en: 'Every 10 items = 1 pt (1–19 = 1, 20–29 = 2, 30+ = 3). Fail and the rival scores!',
    },
  ],
  'khammen-al-jawab': [
    {
      ar: '3 جولات حماسية: في كل جولة 10 إجابات مخفية و60 ثانية للسباق السريع.',
      en: '3 fast rounds: each has 10 hidden answers and a 60-second speed race.',
    },
    {
      ar: 'من يكتب الإجابة أولاً يكشف البطاقة بلونه! صاحب أكبر عدد إجابات يفوز بنقاط الجولة.',
      en: 'First to type an answer claims the card in their color! Most cards wins the round.',
    },
    {
      ar: 'النقاط تتضاعف: الجولة الأولى (1x) ← الثانية (2x) ← الثالثة الحاسمة (4x)!',
      en: 'Multipliers escalate: Round 1 (1x) → Round 2 (2x) → Round 3 (4x)!',
    },
  ],
  'osloub-sah': [
    {
      ar: 'سؤال واحد في كل جولة، وإجابة صحيحة واحدة فقط والبقية إجابات مخادعة.',
      en: 'One question per round: only one player gets the real truth, everyone else gets a clever bluff.',
    },
    {
      ar: 'دافع عن إجابتك وأقنع الجميع أنها الحقيقة — حتى لو كنت تعلم أنها خاطئة!',
      en: 'Pitch your answer and convince everyone it is true — even when you know it is a bluff!',
    },
    {
      ar: 'اكسب +100 نقطة عن كل لاعب تخدعه أو تصوّت له بشكل صحيح، وصاحب الحقيقة يكسب عن كل مقتنع.',
      en: 'Score +100 pts per fooled voter or correct vote; truth-teller scores per convinced player.',
    },
  ],
  'kalimat-al-sir': [
    {
      ar: 'فريقان (ملمّح + مخمّن): يرى الملمّحون الكلمة الفرعية فقط ويعطون تلميحاً من كلمة واحدة.',
      en: '2 teams (Clue-Giver + Guesser): Clue-givers see the sub-word and give a 1-word hint.',
    },
    {
      ar: 'تبدأ النقاط من 500 وتنقص 100 مع كل كلمة فرعية إضافية (500 ← 400 ← 300 ← 200 ← 100).',
      en: 'Points start at 500 and drop by 100 per extra sub-word (500 down to 100).',
    },
    {
      ar: 'اكشف الكلمة الأم الرابطة بين الكلمات الخمس، وأول فريق يحصد 3 جولات يفوز!',
      en: 'Crack the Mother Word linking all 5 sub-words; first team to 3 rounds wins!',
    },
  ],
  jackaroo: [
    {
      ar: 'أخرج أحجارك من البيت باستخدام الـ A أو K وأدخلها جميعاً لمسار الفوز.',
      en: 'Use A or K to bring marbles out of home and race them all into your safe finish.',
    },
    {
      ar: 'بطاقات خاصة: 4 للخلف، J للتبديل، 10 للحرق أو 10 خطوات، و7 لتقسيم الخطوات بين حجرين.',
      en: 'Special cards: 4 moves back, J swaps, 10 burns or moves 10, and 7 splits across two marbles.',
    },
    {
      ar: 'الوقوف على حجر الخصم يعيده للبيت، وإذا أنهيت أحجارك تساعد خويك.',
      en: 'Landing on an opponent sends them home; once you finish, you help your partner.',
    },
  ],
  raht_feiha: [
    {
      ar: 'اجمع أوراق الكومبو وهاجم الخصوم لتقليل قلوبهم والبقاء آخر لاعب.',
      en: 'Collect combos and play attack cards to knock opponents out and be the last standing.',
    },
    {
      ar: 'دافع بأوراق الصد أو الدرع، واستبدل الأوراق المزعجة بذكاء قبل دورك.',
      en: 'Defend with shield cards and swap or discard dangerous cards at the right time.',
    },
    {
      ar: 'رمي 5 أوراق مختلفة يتيح لك التبديل والتنفس من جديد في الجولات الحرجة.',
      en: 'Discarding 5 different cards lets you reset and recover in tough rounds.',
    },
  ],
  'lines-and-boxes': [
    {
      ar: 'في دورك ارسم خطاً واحداً بين نقطتين متجاورتين على الشبكة.',
      en: 'On your turn, draw a single line between two adjacent dots.',
    },
    {
      ar: 'إغلاق الضلع الرابع لأي مربع يمنحك نقطة ودور إضافي فوراً.',
      en: 'Completing the fourth side of a box scores a point and grants an extra turn.',
    },
    {
      ar: 'يفوز صاحب أكبر عدد من المربعات عند امتلاء الشبكة كاملة.',
      en: 'The player with the most claimed boxes wins when the grid is full.',
    },
  ],
  uno: [
    {
      ar: 'طابق الورقة العليا على الطاولة من حيث اللون أو الرقم أو الرمز.',
      en: 'Match the top discard card by color, number, or action symbol.',
    },
    {
      ar: 'أوراق الحركة (تخطي، عكس، +2، +4، وتغيير اللون) تقلب مجرى الجولة.',
      en: 'Action cards (Skip, Reverse, +2, Wild, +4) shake up the turn order.',
    },
    {
      ar: 'أول لاعب يفرغ يده يفوز؛ لا تنسَ إعلان "أونو" عندما تبقى لك ورقة واحدة!',
      en: 'Empty your hand first to win — remember to call UNO with one card left!',
    },
  ],
  'knight-chase': [
    {
      ar: 'حرّك حصانك بحركة حرف L الكلاسيكية (خطوتان + خطوة جانبية).',
      en: 'Move your knight in a classic L-shape (two squares plus one perpendicular).',
    },
    {
      ar: 'كل خانة تغادرها تُغلق للأبد وتضيّق المساحة على خصمك.',
      en: 'Every square you leave becomes blocked forever, shrinking the board.',
    },
    {
      ar: 'يفوز آخر لاعب يملك حركة قانونية متاحة لحصانه.',
      en: 'The last player with a legal knight move wins.',
    },
  ],
  quoridor: [
    {
      ar: 'في دورك إما تحرّك بيدقك خطوة واحدة أو تضع جداراً لإعاقة الخصم.',
      en: 'On your turn, either move your pawn one step or place a wall to slow opponents.',
    },
    {
      ar: 'ممنوع إغلاق الطريق بالكامل — يجب أن يبقى مسار مفتوح دائماً للوصول.',
      en: 'You can never completely trap a player — an open path to the goal must remain.',
    },
    {
      ar: 'أول من يصل إلى الصف المقابل له يفوز بالمباراة.',
      en: 'First player to reach the opposite baseline wins.',
    },
  ],
  'paper-soccer': [
    {
      ar: 'مرّر الكرة على النقاط الشبكية باتجاه مرمى خصمك.',
      en: 'Connect grid dots to kick the ball toward your opponent’s goal.',
    },
    {
      ar: 'عند لمس نقطة مستخدمة سابقاً أو الجدار ترتد الكرة وتحصل على حركة إضافية.',
      en: 'Hitting a previously visited dot or wall bounces the ball for another move.',
    },
    {
      ar: 'سجّل هدفاً في مرمى الخصم أو احبسه بلا حركات متاحة لتفوز.',
      en: 'Score inside the opponent’s goal or trap them with no legal moves to win.',
    },
  ],
  'black-hole': [
    {
      ar: 'يتناوب اللاعبان وضع الأرقام المتصاعدة (1، 2، 3...) في دوائر المثلث.',
      en: 'Players alternate placing ascending numbers (1, 2, 3...) into the triangle.',
    },
    {
      ar: 'آخر دائرة فارغة تتحول إلى «ثقب أسود» يبتلع كل الأرقام الملاصقة له.',
      en: 'The final empty circle becomes a Black Hole that swallows all adjacent numbers.',
    },
    {
      ar: 'يفوز اللاعب صاحب أقل مجموع من الأرقام المبتلَعة!',
      en: 'The player with the lowest sum of swallowed numbers wins!',
    },
  ],
  'fastest-tap': [
    {
      ar: 'اضغط الأرقام أو الأهداف المطلوبة بأسرع ما يمكن عند بدء الجولة.',
      en: 'Tap the target numbers or items as fast as possible once the round begins.',
    },
    {
      ar: 'الدقة مهمة — الضغط الخاطئ يضيّع وقتك ويمنح خصمك الأفضلية.',
      en: 'Accuracy matters — wrong taps waste time and give your rival an edge.',
    },
    {
      ar: 'أسرع لاعب يُنهي السباق أو يحقق أعلى نقاط يفوز.',
      en: 'The fastest player to finish or score the highest wins.',
    },
  ],
  'number-race': [
    {
      ar: 'راقب الرقم المطلوب وابحث عنه بسرعة على اللوحة قبل منافسك.',
      en: 'Spot the target number on the grid before your opponent does.',
    },
    {
      ar: 'كل رقم تصيده أولاً يُسجَّل لك ويقربك من خط النهاية.',
      en: 'Each number you claim first scores a point and moves you closer to winning.',
    },
    {
      ar: 'يحتاج تركيزاً وملاحظة سريعة — صاحب أكبر رصيد يفوز!',
      en: 'Pure focus and quick eyes — highest score at the end takes the win!',
    },
  ],
  'beach-towels': [
    {
      ar: 'رتّب مناشفك الملونة على شبكة الشاطئ دون تداخل مع المناشف الأخرى.',
      en: 'Place your towels onto the beach grid without overlapping existing pieces.',
    },
    {
      ar: 'خطّط لمساحتك بذكاء لتغلق الزوايا وتُضيّق فرص خصمك.',
      en: 'Plan your placements carefully to save room and block your opponent.',
    },
    {
      ar: 'يفوز من ينجح في وضع أكبر عدد من المناشف أو يبقي له حركة أخيرة.',
      en: 'The player who places the most towels or makes the final legal move wins.',
    },
  ],
  'double-bingo': [
    {
      ar: 'لكل لاعب لوحة سرّية 5×5 مرتبة فيها الأرقام من 1 إلى 25.',
      en: 'Each player arranges numbers 1–25 on a secret 5×5 board.',
    },
    {
      ar: 'يتناوب اللاعبان اختيار رقم، فيُشطب فوراً من اللوحتين معاً.',
      en: 'Players take turns calling a number, crossing it off on both boards.',
    },
    {
      ar: 'أول من يكمل خطّين كاملين (أفقي، رأسي، أو قطري) يفوز بالتحدّي!',
      en: 'First to complete two full lines (row, column, or diagonal) wins!',
    },
  ],
  'guess-who': [
    {
      ar: 'اختر شخصية سرّية واحتفظ بها سراً عن اللاعبين الآخرين.',
      en: 'Pick a secret character and keep it hidden from other players.',
    },
    {
      ar: 'اسأل أسئلة «نعم أو لا» لتصفية الشخصيات وتضييق الاحتمالات.',
      en: 'Ask yes/no questions to eliminate faces and narrow down the answer.',
    },
    {
      ar: 'أول لاعب يخمّن شخصية خصمه بشكل صحيح يحسم الجولة!',
      en: 'First player to correctly guess their target’s character wins!',
    },
  ],
  pengoloo: [
    {
      ar: 'ارمِ نردي الألوان ثم اكشف بطريقين للبحث عن البيض المطابق تحتهما.',
      en: 'Roll the two colored dice, then peek under two penguins to match the egg colors.',
    },
    {
      ar: 'كل تطابق صحيح يضيف البطريق إلى لوحك الجليدي ويمنحك دوراً إضافياً.',
      en: 'Each match adds the penguin to your iceberg and grants an extra turn.',
    },
    {
      ar: 'تذكّر أماكن البيض جيداً لتجمع 6 بطاريق أو تسرقها من خصومك وتفوز!',
      en: 'Remember egg spots well to collect 6 penguins (or steal from rivals) to win!',
    },
  ],
  'shape-hunt': [
    {
      ar: 'تُرمى النردات الثلاثية لتحديد الشكل واللون والرقم المطلوب معاً.',
      en: 'Three dice roll together to define the target shape, color, and number.',
    },
    {
      ar: 'سابق الجميع واضغط على المربع المطابق على الشبكة بأسرع وقت.',
      en: 'Race everyone else to tap the matching tile on the board first.',
    },
    {
      ar: 'كل إجابة صحيحة تحرّك بيدقك وتمنحك عملة ذهبية — الأسرع يفوز!',
      en: 'Every correct find advances your pawn and awards a gold coin!',
    },
  ],
  'al-talmeeh': [
    {
      ar: 'يرى المساعدون الكلمة السرية ويكتب كل واحد تلميحاً من كلمة واحدة فقط.',
      en: 'Helpers see the secret word and each writes a single-word clue.',
    },
    {
      ar: 'أي تلميحات متطابقة أو متشابهة تُحذف تلقائياً قبل أن يراها المخمّن!',
      en: 'Duplicate or too-similar clues are removed before the guesser sees them!',
    },
    {
      ar: 'اعملوا كفريق لتخمين أكبر عدد من الكلمات عبر الجولات.',
      en: 'Work together as a team to guess as many words as possible!',
    },
  ],
  spyfall: [
    {
      ar: 'الجميع يعرف الكلمة السرية إلا الجاسوس الذي يحاول إخفاء جهله بها.',
      en: 'Everyone knows the secret word except the Imposter trying to blend in.',
    },
    {
      ar: 'اسألوا بعضكم أسئلة ذكية دون كشف الكلمة بشكل مباشر.',
      en: 'Ask clever questions without giving the secret word away directly.',
    },
    {
      ar: 'صوّتوا لكشف الجاسوس قبل أن يخطف الفوز بتخمين الكلمة السرية!',
      en: 'Vote to catch the Imposter before they guess the secret word and steal the win!',
    },
  ],
  'cockroach-poker': [
    {
      ar: 'مرّر بطاقة مقلوبة لخصم وقل نوع الحشرة — سواء كنت صادقاً أو مخادعاً.',
      en: 'Pass a face-down card to an opponent and declare a critter — truth or bluff.',
    },
    {
      ar: 'المستلم إما يقول «صدق/كذب» أو ينظر للبطاقة ويمررها للاعب آخر.',
      en: 'The receiver either calls Truth/Lie or peeks and passes the card to someone else.',
    },
    {
      ar: 'من يخطئ في التخمين يأخذ البطاقة أمامه، واجمع 4 من نفس النوع فتخسر!',
      en: 'Whoever guesses wrong keeps the card face-up — 4 of a kind loses!',
    },
  ],
  coup: [
    {
      ar: 'لكل لاعب شخصيتان سريتان؛ يمكنك تنفيذ قدرة أي شخصية حتى لو لا تملكها.',
      en: 'Each player holds 2 hidden characters; you may claim any role’s action, bluff or not.',
    },
    {
      ar: 'إذا تحداك خصمك وكُشف خداعك تخسر بطاقة، وإذا كنت صادقاً يخسر هو!',
      en: 'If challenged and caught bluffing you lose a card; if honest, the challenger loses one!',
    },
    {
      ar: 'اجمع العملات للانقلاب (Coup) وابقَ آخر لاعب يملك بطاقة نفوذ على الطاولة.',
      en: 'Save coins for a Coup and be the last player with influence remaining!',
    },
  ],
  'insan-hayawan': [
    {
      ar: 'في كل جولة يظهر حرف عربي عشوائي وفئات (إنسان، حيوان، نبات، جماد، بلاد...).',
      en: 'Each round draws a random Arabic letter with categories to fill in.',
    },
    {
      ar: 'أسرع بكتابة إجابات تبدأ بالحرف المطلوب واضغط «ستوب» لإنهاء الجولة!',
      en: 'Race to fill valid answers starting with that letter and hit Stop!',
    },
    {
      ar: 'الإجابات الفريدة تمنح نقاطاً أعلى، وصاحب أكبر مجموع بعد الجولات يفوز!',
      en: 'Unique answers earn more points — highest total score wins!',
    },
  ],
  set: [
    {
      ar: 'ابحث عن 3 بطاقات بحيث تكون كل خاصية (الشكل، اللون، العدد، التظليل) متطابقة تماماً أو مختلفة تماماً.',
      en: 'Find 3 cards where each feature (shape, color, count, shading) is all-same or all-different.',
    },
    {
      ar: 'يتنافس الجميع في نفس اللحظة: السِت الصحيح يمنح +1 نقطة، والخاطئ يخصم نقطة ويجمدك مؤقتاً.',
      en: 'Everyone races simultaneously: valid SET gives +1 pt; invalid costs -1 pt and briefly freezes you.',
    },
    {
      ar: 'إذا لم يوجد أي سِت على الطاولة، اضغط «أضف 3 بطاقات» لإضافة بطاقات جديدة من الرزمة.',
      en: 'If no SET exists on the board, tap "Add 3 Cards" to deal 3 more from the deck.',
    },
  ],
  'speed-cups': [
    {
      ar: 'لكل لاعب 5 أكواب ملونة (أحمر، أزرق، أصفر، أخضر، أسود) وتُكشف بطاقة نمط في المنتصف.',
      en: 'Each player has 5 colored cups (Red, Blue, Yellow, Green, Black) and a pattern card appears in the center.',
    },
    {
      ar: 'رتّب أكوابك بالسحب والإفلات أو بالضغط السريع لتطابق النمط (أفقي، عمودي، أو تجميع مرسوم).',
      en: 'Arrange your cups via drag & drop or rapid tap to match the pattern (row, tower, or illustrated cluster).',
    },
    {
      ar: 'اضغط الجرس أولاً بترتيب صحيح لتفوز بالبطاقة (+1 نقطة)، واحذر من الخطأ!',
      en: 'Slam the bell first with the right order to win the card (+1 pt) — wrong bells carry a penalty!',
    },
  ],
  'family-feud': [
    {
      ar: 'تبدأ كل جولة بمواجهة (Face-Off): أسرع من يضغط الجرس يجيب، والفريق الأعلى نقاطاً يختار اللعب أو التمرير.',
      en: 'Each round starts with a Face-Off buzzer: highest answer wins control and chooses Play or Pass.',
    },
    {
      ar: 'يكشف الفريق المسيطر الإجابات بالتناوب، وإذا وصل لـ 3 أخطاء (XXX) يحصل الخصم على فرصة سرقة النقاط!',
      en: 'Controlling team guesses answers in turns; 3 strikes (XXX) gives the opposing team one Steal attempt!',
    },
    {
      ar: 'تتضاعف النقاط في الجولات المتقدمة (2x ثم 3x)، ويمكنك اللعب بمقدم آلي أو مقدم بشري من الإعدادات.',
      en: 'Points multiply in later rounds (2x, 3x), and you can play with Auto Host or Human Host in settings.',
    },
  ],
};
