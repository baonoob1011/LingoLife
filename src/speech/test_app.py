"""Unit tests for src/speech/app.py (normalization, hints, locales, malformed audio)."""

import base64
import unittest

from fastapi import HTTPException

import app


class SpeechAppTest(unittest.TestCase):
    def test_parse_hints_deduplicates_case_insensitively(self):
        result = app.parse_hints("menu, Latte, latte, Small,  , Large")
        self.assertEqual(result, ["menu", "Latte", "Small", "Large"])

    def test_build_initial_prompt_uses_locale_prefix_and_lowercase_terms(self):
        en_prompt = app.build_initial_prompt("en", "Menu, Latte, Oat milk")
        self.assertEqual(
            en_prompt,
            "Customer speaking in a shop. Vocabulary: menu, latte, oat milk.",
        )
        vi_prompt = app.build_initial_prompt("vi", "thực đơn, Trà đen")
        self.assertIn("Khách hàng giao tiếp tại cửa hàng.", vi_prompt)
        self.assertIn("thực đơn, trà đen", vi_prompt)
        self.assertIsNone(app.build_initial_prompt("en", "   "))

    def test_normalize_transcript_repairs_menu_slip_only_when_menu_in_hints(self):
        fixed = app.normalize_transcript(
            "Hi, can you see me now please?", "en", "menu, confirm, cancel"
        )
        self.assertEqual(fixed, "Hi, can I see the menu please?")

        unchanged = app.normalize_transcript(
            "Hi, can you see me now please?", "en", "confirm, cancel"
        )
        self.assertEqual(unchanged, "Hi, can you see me now please?")

        unchanged_vi = app.normalize_transcript(
            "Hi, can you see me now please?", "vi", "menu"
        )
        self.assertEqual(unchanged_vi, "Hi, can you see me now please?")

    def test_normalize_transcript_snaps_menu_pronunciation_slips_from_hints(self):
        hints = "menu, Espresso, Latte, Cappuccino, Croissant, Mocha, Matcha Latte"
        self.assertEqual(
            app.normalize_transcript("I want one expresso, please.", "en", hints),
            "I want one Espresso, please.",
        )
        self.assertEqual(
            app.normalize_transcript("Can I get a capuchino and a crossant?", "en", hints),
            "Can I get a Cappuccino and a Croissant?",
        )
        self.assertEqual(
            app.normalize_transcript("One matcha latay please", "en", hints),
            "One Matcha Latte please",
        )
        # Everyday words must never be rewritten into menu items.
        self.assertEqual(
            app.normalize_transcript("See you later with a letter", "en", hints),
            "See you later with a letter",
        )

    def test_language_validation_accepts_supported_and_rejects_unsupported(self):
        self.assertEqual(app.Input(locale="en-US").language(), "en")
        self.assertEqual(app.Input(locale="vi-VN").language(), "vi")
        self.assertEqual(app.Input(locale="ja-JP").language(), "ja")
        self.assertEqual(app.Input(locale="zh-CN").language(), "zh")
        with self.assertRaises(HTTPException) as ctx:
            app.Input(locale="fr-FR").language()
        self.assertEqual(ctx.exception.status_code, 422)

    def test_samples_rejects_empty_and_malformed_audio(self):
        for bad in [
            "",
            "not-valid-base64!!!",
            base64.b64encode(b"plain text not webm or ogg").decode(),
            base64.b64encode(b"\x1aE\xdf\xa3truncated").decode(),
        ]:
            with self.assertRaises(HTTPException) as ctx:
                app.samples(bad)
            self.assertEqual(ctx.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
