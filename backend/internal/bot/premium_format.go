package bot

import (
	"fmt"
	"regexp"
	"strings"
)

type premiumEmojiEntry struct {
	Symbol   string
	Fallback string
	EmojiID  string
}

// Verified animated custom emoji IDs fetched directly from Telegram Bot API
// (Official Telegram Topic Icons + RestrictedEmoji + TonEmoji packs).
var premiumEmojiCatalog = []premiumEmojiEntry{
	{Symbol: "⚡️", Fallback: "⚡️", EmojiID: "5312016608254762256"},
	{Symbol: "⭐️", Fallback: "⭐️", EmojiID: "5235579393115438657"},
	{Symbol: "🏛️", Fallback: "🏛", EmojiID: "5350548830041415279"},
	{Symbol: "⚡", Fallback: "⚡️", EmojiID: "5312016608254762256"},
	{Symbol: "⭐", Fallback: "⭐️", EmojiID: "5235579393115438657"},
	{Symbol: "🚀", Fallback: "🚀", EmojiID: "5445284980978621387"},
	{Symbol: "🔥", Fallback: "🔥", EmojiID: "5312241539987020022"},
	{Symbol: "💎", Fallback: "💎", EmojiID: "5309958691854754293"},
	{Symbol: "💰", Fallback: "💰", EmojiID: "5350452584119279096"},
	{Symbol: "💸", Fallback: "💸", EmojiID: "5309929258443874898"},
	{Symbol: "🎉", Fallback: "🎉", EmojiID: "5310228579009699834"},
	{Symbol: "🪙", Fallback: "🪙", EmojiID: "5377690785674175481"},
	{Symbol: "💵", Fallback: "💵", EmojiID: "5201873447554145566"},
	{Symbol: "📈", Fallback: "📈", EmojiID: "5350305691942788490"},
	{Symbol: "🏆", Fallback: "🏆", EmojiID: "5312315739842026755"},
	{Symbol: "👑", Fallback: "👑", EmojiID: "5357107601584693888"},
	{Symbol: "🎁", Fallback: "🎁", EmojiID: "5199749070830197566"},
	{Symbol: "🪄", Fallback: "🪄", EmojiID: "5260426225599405269"},
	{Symbol: "✨", Fallback: "✨", EmojiID: "5472164874886846699"},
	{Symbol: "💥", Fallback: "💥", EmojiID: "5469785308386041323"},
	{Symbol: "✅", Fallback: "✅", EmojiID: "5237699328843200968"},
	{Symbol: "👇", Fallback: "👇", EmojiID: "5470177992950946662"},
	{Symbol: "🤑", Fallback: "🤑", EmojiID: "5373303394976929925"},
	{Symbol: "🥳", Fallback: "🥳", EmojiID: "5370870691140737817"},
	{Symbol: "🔔", Fallback: "🔔", EmojiID: "5242628160297641831"},
	{Symbol: "📣", Fallback: "📣", EmojiID: "5309984423003823246"},
	{Symbol: "💬", Fallback: "💬", EmojiID: "5417915203100613993"},
	{Symbol: "👥", Fallback: "👥", EmojiID: "5372926953978341366"},
	{Symbol: "🔋", Fallback: "🔋", EmojiID: "5307905813451397794"},
	{Symbol: "🏦", Fallback: "🏦", EmojiID: "5264895611517300926"},
	{Symbol: "💯", Fallback: "💯", EmojiID: "5188208446461188962"},
	{Symbol: "🛒", Fallback: "🛒", EmojiID: "5431492767249342908"},
	{Symbol: "🤖", Fallback: "🤖", EmojiID: "5309832892262654231"},
	{Symbol: "💼", Fallback: "💼", EmojiID: "5348227245599105972"},
	{Symbol: "🏛", Fallback: "🏛", EmojiID: "5350548830041415279"},
	{Symbol: "🔎", Fallback: "🔎", EmojiID: "5309965701241379366"},
	{Symbol: "🌟", Fallback: "🌟", EmojiID: "5458799228719472718"},
	{Symbol: "🎯", Fallback: "🎯", EmojiID: "5350460637182993292"},
	{Symbol: "❌", Fallback: "❌", EmojiID: "5465665476971471368"},
}

var (
	reExistingTgEmoji = regexp.MustCompile(`<tg-emoji\s+emoji-id="(\d+)">([^<]*)</tg-emoji>`)
	reMarkdownLink    = regexp.MustCompile(`\[([^\]]+)\]\((https?://[^\s)]+)\)`)
	reMarkdownCode    = regexp.MustCompile("`([^`\n]+)`")
	reMarkdownBold    = regexp.MustCompile(`\*([^*\n]+)\*`)
)

// FormatTelegramPremiumHTML converts user-friendly Markdown + emojis into Telegram HTML
// using verified animated <tg-emoji> tags, and also returns a clean HTML fallback without custom emojis.
func FormatTelegramPremiumHTML(input string) (premiumHTML string, fallbackHTML string) {
	// 1. Protect any explicit <tg-emoji> tags supplied by the user
	type preservedTag struct {
		token    string
		emojiID  string
		fallback string
	}
	var preserved []preservedTag
	work := reExistingTgEmoji.ReplaceAllStringFunc(input, func(match string) string {
		subs := reExistingTgEmoji.FindStringSubmatch(match)
		if len(subs) == 3 {
			tok := fmt.Sprintf("\x00TGE_%d\x00", len(preserved))
			preserved = append(preserved, preservedTag{token: tok, emojiID: subs[1], fallback: subs[2]})
			return tok
		}
		return match
	})

	// 2. Escape raw HTML special characters in user text
	work = strings.ReplaceAll(work, "&", "&amp;")
	work = strings.ReplaceAll(work, "<", "&lt;")
	work = strings.ReplaceAll(work, ">", "&gt;")

	// 3. Convert Markdown formatting to HTML tags
	work = reMarkdownLink.ReplaceAllString(work, `<a href="$2">$1</a>`)
	work = reMarkdownCode.ReplaceAllString(work, `<code>$1</code>`)
	work = reMarkdownBold.ReplaceAllString(work, `<b>$1</b>`)

	// Build fallback HTML (standard emojis, valid HTML)
	fallbackHTML = work
	for _, p := range preserved {
		fallbackHTML = strings.ReplaceAll(fallbackHTML, p.token, p.fallback)
	}

	// Build premium HTML by upgrading standard emojis outside HTML tags to <tg-emoji>
	var sb strings.Builder
	inTag := false
	for i := 0; i < len(work); {
		if work[i] == '<' {
			inTag = true
			sb.WriteByte(work[i])
			i++
			continue
		}
		if work[i] == '>' {
			inTag = false
			sb.WriteByte(work[i])
			i++
			continue
		}
		if inTag {
			sb.WriteByte(work[i])
			i++
			continue
		}

		// Preserve explicit token if present
		matchedToken := false
		for _, p := range preserved {
			if strings.HasPrefix(work[i:], p.token) {
				sb.WriteString(`<tg-emoji emoji-id="` + p.emojiID + `">` + p.fallback + `</tg-emoji>`)
				i += len(p.token)
				matchedToken = true
				break
			}
		}
		if matchedToken {
			continue
		}

		matchedEmoji := false
		for _, entry := range premiumEmojiCatalog {
			if strings.HasPrefix(work[i:], entry.Symbol) {
				sb.WriteString(`<tg-emoji emoji-id="` + entry.EmojiID + `">` + entry.Fallback + `</tg-emoji>`)
				i += len(entry.Symbol)
				matchedEmoji = true
				break
			}
		}
		if matchedEmoji {
			continue
		}

		sb.WriteByte(work[i])
		i++
	}

	return sb.String(), fallbackHTML
}

// inferButtonStyleAndIcon assigns an animated custom emoji icon ID and Bot API button style
// matching the button's action so buttons look vibrant and animated in Telegram.
func inferButtonStyleAndIcon(text string) (iconID string, style string) {
	lower := strings.ToLower(text)
	switch {
	case strings.Contains(lower, "support") || strings.Contains(lower, "@bonkcs99"):
		return "5417915203100613993", "primary" // 💬 animated
	case strings.Contains(lower, "withdraw") || strings.Contains(lower, "payout") || strings.Contains(lower, "cash out"):
		return "5309929258443874898", "success" // 💸 animated
	case strings.Contains(lower, "ad") || strings.Contains(lower, "35") || strings.Contains(lower, "watch"):
		return "5350460637182993292", "primary" // 🎯 animated
	case strings.Contains(lower, "task") || strings.Contains(lower, "tesla") || strings.Contains(lower, "tasky") || strings.Contains(lower, "bonus"):
		return "5199749070830197566", "success" // 🎁 animated
	case strings.Contains(lower, "invite") || strings.Contains(lower, "team") || strings.Contains(lower, "10%"):
		return "5372926953978341366", "success" // 👥 animated
	case strings.Contains(lower, "vip") || strings.Contains(lower, "$50") || strings.Contains(lower, "$10") || strings.Contains(lower, "tier"):
		return "5357107601584693888", "success" // 👑 animated
	case strings.Contains(lower, "earn") || strings.Contains(lower, "daily") || strings.Contains(lower, "invest") || strings.Contains(lower, "cash") || strings.Contains(lower, "$"):
		return "5350452584119279096", "success" // 💰 animated
	case strings.Contains(lower, "claim") || strings.Contains(lower, "bonus") || strings.Contains(lower, "gift"):
		return "5199749070830197566", "success" // 🎁 animated
	case strings.Contains(lower, "market") || strings.Contains(lower, "upgrade"):
		return "5309958691854754293", "primary" // 💎 animated
	default:
		return "5445284980978621387", "primary" // 🚀 animated
	}
}

func stripKeyboardPremium(kb InlineKeyboardMarkupCustom) InlineKeyboardMarkupCustom {
	cleanRows := make([][]InlineKeyboardButtonWithWebApp, len(kb.InlineKeyboard))
	for rIdx, row := range kb.InlineKeyboard {
		cleanRow := make([]InlineKeyboardButtonWithWebApp, len(row))
		for cIdx, btn := range row {
			btn.IconCustomEmojiID = ""
			btn.Style = ""
			cleanRow[cIdx] = btn
		}
		cleanRows[rIdx] = cleanRow
	}
	return InlineKeyboardMarkupCustom{InlineKeyboard: cleanRows}
}
