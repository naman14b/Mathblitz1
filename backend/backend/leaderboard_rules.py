"""What the public leaderboard accepts. Children read it, so rude names are never shown."""
import re

HIDDEN_NAME = "Player"

# Above what a perfect round can reach. Blitz: one answer every 0.72 seconds for a minute,
# at 35 points each. Daily Math Sprint ends at 10 right answers.
MAX_SCORES = {"classic": 3000, "daily": 10}

# Rude wherever they appear in a name
_ANYWHERE = [
    "fuck", "fuk", "bitch", "bastard", "asshole", "arsehole", "bullshit", "nigger", "nigga", "faggot",
    "pussy", "whore", "slut", "porn", "motherf", "dickhead", "cocksuck", "wanker",
    "chutiya", "chutiy", "madarchod", "maderchod", "behenchod", "bhenchod", "bahenchod", "bhosdi",
    "bhosadi", "gandu", "randwa",
]
# Only rude as a whole word, because real names contain them (Harshit, Gandhi, Chutki)
_WHOLE_WORD = [
    "shit", "sex", "sexy", "dick", "cock", "cunt", "cum", "penis", "vagina", "boob", "boobs", "rape",
    "rapist", "nazi", "hitler", "ass", "tits", "fag", "xxx",
    "chut", "gand", "gaand", "lund", "lauda", "lavda", "loda", "randi", "harami", "kamina", "bsdk", "mc bc",
]
_LOOKALIKES = str.maketrans("013457@$!", "oieastasi")


def _pattern(word: str) -> str:
    # Repeated letters don't hide a word: "fuuuck"
    return r"\s+".join("".join(f"{re.escape(letter)}+" for letter in part) for part in word.split())


_ANYWHERE_RE = re.compile("|".join(map(_pattern, _ANYWHERE)))
_WHOLE_WORD_RE = re.compile(rf"(?<![a-z])(?:{'|'.join(map(_pattern, _WHOLE_WORD))})(?![a-z])")


def is_rude(name: str) -> bool:
    text = name.lower()
    for version in (text, text.translate(_LOOKALIKES)):
        words = re.sub(r"[^a-z]+", " ", version)
        # Also catches "f u c k" and "f.u.c.k"
        spelled_out = re.sub(r"\b(\w) (?=\w\b)", r"\1", words)
        if any(_ANYWHERE_RE.search(form) or _WHOLE_WORD_RE.search(form) for form in (words, spelled_out)):
            return True
    return False


def public_name(name: str) -> str:
    """The name to show on the leaderboard. Rude names, links and contact details become "Player"."""
    clean = " ".join("".join(c for c in name if c.isprintable()).split())
    has_contact = re.search(r"https?:|www\.|\.com\b|@\w+\.|\d{7,}", clean, re.IGNORECASE)
    if not clean or has_contact or is_rude(clean):
        return HIDDEN_NAME
    return clean
