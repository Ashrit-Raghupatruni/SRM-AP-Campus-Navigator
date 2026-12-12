import json

with open(r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.system_generated\logs\transcript.jsonl", "r", encoding="utf-8") as f:
    for line in f:
        obj = json.loads(line)
        idx = obj.get("step_index", 0)
        if idx in range(3900, 4120):
            content = str(obj.get("content", ""))
            thinking = str(obj.get("thinking", ""))
            if "CV" in content or "CV" in thinking or "kml" in content.lower():
                print(f"Step {idx} ({obj.get('type')}): {content[:200]}")
