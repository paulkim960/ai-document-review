"""Extract revised terms from five fictional clause pairs on a local CPU."""

import argparse
import hashlib
import json
from pathlib import Path

import llama_cpp

HERE = Path(__file__).resolve().parent
MODEL = "Qwen2.5-0.5B-Instruct Q4_K_M"
SHA = "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path, help="Path to the pinned GGUF weights")
    parser.add_argument("--output", type=Path, default=Path("rerun.json"))
    args = parser.parse_args()
    digest = hashlib.sha256()
    with args.model.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != SHA:
        parser.error("Expected the pinned Qwen Q4_K_M weights")
    model = llama_cpp.Llama(model_path=str(args.model), n_ctx=2048, n_threads=4,
                            n_gpu_layers=0, seed=42, verbose=False)
    inputs = (HERE / DATA).read_bytes()
    record = {
        "model": MODEL,
        "sha256": SHA,
        "llama_cpp_python": llama_cpp.__version__,
        "input_sha256": hashlib.sha256(inputs).hexdigest(),
        "prompt": PROMPT,
        **predict(model, json.loads(inputs)),
    }
    args.output.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n",
                           encoding="utf-8")


DATA = "clauses.json"
PROMPT = """Compare the old and new clause. Copy the phrase that changed from the NEW clause.
Quote exactly, including units, currency, dates or negation. Return only the new phrase.
Example: Old: Deliver in 8 days. New: Deliver in 6 weeks. Answer: 6 weeks"""


def predict(model, rows):
    results = []
    for row in rows:
        message = f"Old: {row['before']}\nNew: {row['after']}\nAnswer:"
        answer = model.create_chat_completion(
            messages=[{"role": "system", "content": PROMPT},
                      {"role": "user", "content": message}],
            temperature=0, max_tokens=60, stop=["\n"])
        results.append({"id": row["id"],
                        "quote": answer["choices"][0]["message"]["content"].strip()})
    return {"predictions": results}


if __name__ == "__main__":
    main()
