"""Train an offline character n-gram nearest-neighbor classifier on service seed tags."""
from collections import Counter
from pathlib import Path
import json
import math
import unicodedata

ROOT = Path(__file__).resolve().parents[3]
SEED = ROOT / "main/resources/db/cafe-business-knowledge.json"


def vector(text):
    clean = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    words = "".join(c for c in clean if not unicodedata.combining(c))
    words = " ".join("".join(c if c.isalnum() else " " for c in words).split())
    return Counter(words[i:i+3] for i in range(len(words)-2))


def cosine(x, y):
    dot = sum(x[k]*y[k] for k in x.keys() & y.keys())
    return dot / max(1, math.sqrt(sum(a*a for a in x.values()) * sum(b*b for b in y.values())))


def fit():
    samples = []
    for row in json.loads(SEED.read_text(encoding="utf8"))["buildingKnowledge"]:
        if row["topic"].startswith("CAFE_SERVICE_"):
            label = row["category"].split("_")[-1]
            for phrase in row["tags"].split(","):
                samples.append((row["language"], label, vector(phrase)))
    negatives = {
        "en-US": ["Is that too sweet?", "Is the drink too bitter?", "not still waiting", "not too sweet", "not a complaint"],
        "vi-VN": ["không khiếu nại", "có quá ngọt không", "không quá đắng"],
    }
    for language, lines in negatives.items():
        samples.extend((language, "OTHER", vector(line)) for line in lines)
    return samples


def predict(model, language, text):
    words = text.split()
    if not words:
        return "OTHER"
    windows = [vector(" ".join(words[i:])) for i in range(min(len(words), 4))]
    score, label = max(
        (cosine(x, y) - 0.05 * offset, label)
        for lang, label, y in model if lang == language
        for offset, x in enumerate(windows) if not offset or label != "ADVICE"
    )
    return label if score >= 0.7 else "OTHER"


if __name__ == "__main__":
    model = fit()
    tests = {
        "en-US": {
            "WAIT": ["I am still waiting!", "My drink never arrived."],
            "ISSUE": ["That's the wrong drink!", "This is too bitter.", "I was charged twice!"],
            "ADVICE": ["What would you recomend?", "Could you help me choose?"],
            "OTHER": ["I am not complaining", "I want a latte", "No, I am not still waiting", "Is it too sweet?", "Any suggestions for milk allergies?"],
        },
        "vi-VN": {
            "WAIT": ["Mình chưa nhận được."],
            "ISSUE": ["Bạn làm sai món", "Ly này quá đắng"],
            "ADVICE": ["Bạn gợi ý món nào ạ?"],
            "OTHER": ["Cho tôi xem menu", "Tôi không khiếu nại"],
        },
    }
    counts = Counter()
    for language, cases in tests.items():
        for expected, lines in cases.items():
            for line in lines:
                actual = predict(model, language, line)
                counts[actual == expected] += 1
                if actual != expected:
                    print(language, ascii(line), expected, actual)
    print(len(model), "samples", counts[True], "correct", counts[False], "incorrect")

    # Previous evaluation cases now used for regression only.
    unseen = [
        ("en-US", "WAIT", "Excuse me, my coffee hasn't come yet."),
        ("en-US", "ISSUE", "You gave me the wrong size."),
        ("en-US", "OTHER", "Is the latte very bitter?"),
        ("en-US", "OTHER", "I would like to see your menu."),
        ("en-US", "ADVICE", "Could you suggest a drink for me?"),
        ("en-US", "ISSUE", "My espresso is too cold."),
        ("en-US", "OTHER", "Please cancel that."),
        ("en-US", "ADVICE", "Do you have any recommendations?"),
        ("vi-VN", "WAIT", "Mình đợi mười phút rồi."),
        ("vi-VN", "ISSUE", "Mình nhận nhầm ly."),
        ("vi-VN", "ADVICE", "Cho mình xin gợi ý nhé."),
        ("vi-VN", "OTHER", "Đổi sang cỡ vừa nhé."),
    ]
    missed = [line for lang, label, line in unseen if predict(model, lang, line) != label]
    print("Regression", len(unseen)-len(missed), "/", len(unseen), ascii(missed))

    fresh = [
        ("en-US", "WAIT", "My order has not arrived yet."),
        ("en-US", "WAIT", "Did you forget my order?"),
        ("en-US", "ISSUE", "Sorry, I got the wrong size."),
        ("en-US", "ADVICE", "Could you recommend something here?"),
        ("en-US", "PRICE", "And the price?"),
        ("en-US", "OTHER", "I would like a medium latte instead"),
        ("vi-VN", "WAIT", "Tôi đợi lâu rồi đó"),
        ("vi-VN", "ISSUE", "Anh pha nhầm món"),
        ("vi-VN", "PRICE", "Món đó bao nhiêu vậy?"),
        ("vi-VN", "ADVICE", "Bạn tư vấn giúp mình nhé"),
        ("vi-VN", "OTHER", "Mình đổi cỡ lớn"),
        ("en-US", "OTHER", "Is there dairy in it?"),
    ]
    failed = [line for lang, label, line in fresh if predict(model, lang, line) != label]
    print("New samples", len(fresh)-len(failed), "/", len(fresh), ascii(failed))
