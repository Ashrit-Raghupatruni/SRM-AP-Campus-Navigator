import json

with open(r"C:\Users\ashri\.gemini\antigravity\brain\d94f8573-7c39-4768-9a94-21431a4d8657\.system_generated\logs\transcript.jsonl", "r", encoding="utf-8") as f:
    for line in f:
        obj = json.loads(line)
        idx = obj.get("step_index", 0)
        if idx in [3898, 3899, 3900, 3901, 3902, 3903, 3904, 3905, 3906, 3907, 3908]:
            print(f"=== STEP {idx} ===")
            print("Content:", str(obj.get("content"))[:300])
            print("Tool calls:", obj.get("tool_calls"))
