# 🎚️ 主語デカさ調節器 — SubjectSizer

Twitter/X のツイートに含まれる **主語の「デカさ」** を検出・調整する Chrome 拡張機能。

> 例: 「男は〜」 → 「一部の男性は〜」 / 「人類は〜」

## 📦 インストール

1. `chrome://extensions/` を開く
2. 「デベロッパー モード」を ON にする
3. 「パッケージ化されていない拡張機能を読み込む」をクリック
4. この `subject-sizer/` フォルダを選択

## 🎮 使い方

### ポップアップ設定
- **ON/OFF トグル**: 拡張機能のマスタースイッチ
- **API キー**: OpenAI API キーを設定（変換機能に必要）
- **ターゲット**: 主語 / 述語 / 両方
- **モード**:
  - **ちょうど良く**: 主語を適切なサイズに調整
  - **デカく** 🔼: 主語を大きくする（「太郎が」→「人類は」）
  - **小さく** 🔽: 主語を小さくする（「人類は」→「うちの太郎が」）
  - **スライダー** 🎚️: 7段階スライダーでリアルタイム調整

### スライダーモード
右下にフローティングパネルが出現。スライダーで主語のデカさを 7 段階で調整:

| Lv | ラベル | 例 |
|----|--------|-----|
| 1 | 極小 | うちの田中が飯食った |
| 2 | 小さめ | 知り合いの一人が飯食った |
| 3 | 普通 | ある男性が飯を食べた |
| 4 | やや大きい | 男性は飯を食べるものだ |
| 5 | デカい | 男は飯を食う |
| 6 | 巨大 | 人類は食事を摂取する |
| 7 | 宇宙 | 全生命体は栄養を必要とする |

### 作文メーター
ツイート作成中、投稿ボックスの近くに **主語デカさメーター** が表示。
現在入力中のテキストの主語サイズを 1〜7 のゲージで表示し、
🔽 / 🔼 ボタンでその場で調整可能。

### デモモード 🎭
表示されている全ユーザー名をランダムな日本語名に変換。スクリーンショット撮影用。

## 🏗 構成

```
subject-sizer/
├── manifest.json            # Manifest V3
├── popup/
│   ├── popup.html           # 設定 UI
│   ├── popup.css            # ダークテーマ CSS
│   └── popup.js             # 設定ロジック
├── content/
│   ├── content.js           # メインコンテンツスクリプト
│   └── content.css          # フローティング UI スタイル
├── background/
│   └── service-worker.js    # バッジ更新・メッセージハンドリング
├── lib/
│   ├── transform.js         # 変換関数（スタブ）
│   ├── twitter-dom.js       # Twitter DOM 操作
│   └── username-randomizer.js # ユーザー名ランダム化
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## ⚠️ 現在の状態

**スケルトン実装** — UI と DOM 操作は完全に動作しますが、
変換関数（`transformSingle`, `transformSlider`, `detectSubjectSize`）は
**スタブ（ダミーデータを返す）** です。

実際の OpenAI API 呼び出しは未実装です。`lib/transform.js` の TODO コメントを参照してください。

## 🔧 技術仕様

- **Manifest V3** (Chrome Extension)
- **Vanilla JS** — ビルドステップ不要
- **CSS prefix**: `ss-`（Twitter のスタイルとの衝突を回避）
- **Tweet detection**: `[data-testid="tweetText"]`
- **MutationObserver**: 無限スクロール対応
- **WeakMap cache**: 元のツイートテキストを保持

## 📄 ライセンス

MIT
