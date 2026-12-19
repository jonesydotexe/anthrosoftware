"""Small exact-answer exercises with delayed review scheduling."""
from datetime import date, timedelta
from tools.fields import mapping, require, text, integer

INTERVALS = (1, 3, 7, 14, 30, 60, 120)


def learn(op, obj):
    criteria = mapping(obj.get("criteria"), ["prompt", "answer", "hint"])
    prompt = text(criteria.get("prompt"))
    answer = text(criteria.get("answer"))
    if "hint" in criteria:
        text(criteria["hint"])
    if op == "read":
        return {"feedback": {"prompt": prompt}}
    if op == "study":
        return {"feedback": {"prompt": prompt, "answer": answer, "hint": criteria.get("hint", "")}}
    attempt = mapping(obj.get("attempt"), ["date", "response"])
    day = date.fromisoformat(text(attempt.get("date")))
    history = mapping(obj.get("review_history", {}), ["streak", "due"])
    streak = integer(history.get("streak", 0), 0, len(INTERVALS))
    require(not streak or "due" in history)
    due = date.fromisoformat(text(history["due"])) if "due" in history else day
    correct = text(attempt.get("response")).strip().casefold() == answer.strip().casefold()
    feedback = {"correct": correct}
    if op == "practise":
        return {"feedback": feedback}
    if not correct:
        require(day < date.max)
        streak, due = 0, day + timedelta(days=1)
    elif day >= due:
        gap = INTERVALS[min(streak, len(INTERVALS)-1)]
        require((date.max-day).days >= gap)
        due = day + timedelta(days=gap)
        streak = min(len(INTERVALS), streak+1)
    if op == "master":
        feedback["review_milestone"] = correct and streak >= 3
    return {"feedback": feedback, "next_review": {"streak": streak, "due": due.isoformat()}}
