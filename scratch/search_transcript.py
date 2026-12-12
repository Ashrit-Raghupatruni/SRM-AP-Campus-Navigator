import json

with open(r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.system_generated\logs\transcript.jsonl", "r", encoding="utf-8") as f:
    for line in f:
        obj = json.loads(line)
        content = str(obj.get("content", ""))
        thinking = str(obj.get("thinking", ""))
        if "CV-block" in content or "CV-block" in thinking or "CV Raman" in content:
            print("FOUND STEP:", obj.get("step_index"), obj.get("type"))
            for line_c in content.split("\n"):
                if "CV" in line_c or "kml" in line_c.lower():
                    print("  ", line_c[:120])
