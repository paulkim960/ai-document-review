# AI Document Review

**[Review the five changes](https://paulkim960.github.io/ai-document-review/)** · [Compare the source clauses](clauses.json) · [Inspect the saved model run](predictions.json)

A publisher revises a fictional print agreement. A single word changes whether the studio can display its own work. What should a reviewer see before signing off on a quote?

[![The original and revised drafts side by side. The evidence panel checks the model’s fee quote against the revised clause.](docs/preview.jpg)](https://paulkim960.github.io/ai-document-review/)

<details>
<summary>View the mobile layout</summary>

<img src="docs/mobile.jpg" width="320" alt="Stacked revisions and a quote verification panel on a phone.">

</details>

## Try a review

1. Select **Permission**. Clause 03 changes “may retain” to “may not retain.” The model returned the entire sentence. Check the highlighted word against the quote and select **Mark checked**.
2. Select **Try a wrong amount**. This deliberately substitutes `$81,500` for the recorded `$18,500` in clause 01. The amount fails the source check. You can flag it for follow-up or restore the recorded quote. Changing the quote clears the decision for that clause.
3. Review the remaining changes. **Export JSON** becomes available when every clause has a reviewer decision, including any outside the current filter. The download preserves both drafts, quote origins, expected phrases, check results and flags. **Reset** or a reload clears the session.

![A deliberately incorrect fee is labeled as an injected test quote. The reviewer can flag it but cannot mark it checked.](docs/review.jpg)

## What the model did

I ran Qwen2.5-0.5B-Instruct locally on five pre-aligned clause pairs. The prompt asks for the changed phrase from the revised clause. The browser replays those five answers. No document upload, API key or live inference is involved.

| Clause | I required the quote to include | What the reviewer checks |
| --- | --- | --- |
| 01 · Project fee | `$18,500` | Currency and amount |
| 02 · Payment window | `15 business days` | Both the length and type of day changed |
| 03 · Archive rights | `may not` | The new restriction |
| 04 · Delivery date | `April 9, 2027` | Month, day and year |
| 05 · Proof allowance | `2 rounds` | What the number counts |

All five recorded quotes appear verbatim in the revised text and include the required phrase. Clauses 03 and 05 also include extra context. The wrong-amount test is a separate manual example, excluded from the model results.

The [checker](review.mjs) uses a literal substring test and a hand-written phrase for each example. The highlights compare words between a common prefix and suffix. Multiple edits in a clause can share one highlight. This small exercise cannot establish general extraction accuracy, match arbitrary documents or determine the legal implications of an edit. The reviewer records decisions about individual quotes.

## Run and test

Use a local HTTP server so the browser can load the two JSON files and JavaScript modules. Run these commands from the repository root. Tests use Node.js 18 or later.

```sh
node --test review.test.mjs
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8000/). All browser assets are in this repository.

## Repeat the model run

The optional [Python script](reproduce.py) verifies the [Qwen GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) file by SHA-256 before loading the model. Installing the Python binding may require a C++ compiler and CMake.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install llama-cpp-python==0.3.38
curl -fL 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf' -o qwen.gguf
python3 reproduce.py qwen.gguf --output rerun.json
diff -u predictions.json rerun.json
```

The script uses a CPU, a seed of 42 and zero temperature. Results can vary across hardware and builds. The saved run includes the input file hash, weights hash, model name, binding version and prompt. The browser continues to load `predictions.json` when a separate rerun file is present.
