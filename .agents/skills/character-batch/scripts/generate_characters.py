import argparse
import json
import os
import time
from io import BytesIO
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types
from PIL import Image


def load_manifest(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_manifest(path: Path, data: dict) -> None:
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def generate_single(
    client: genai.Client,
    model: str,
    full_prompt: str,
    ref_paths: list[str],
    aspect_ratio: str,
    image_size: str,
    out_path: Path,
) -> None:
    contents: list = []

    # Attach style or character anchor images if provided
    for ref in ref_paths:
        ref_file = Path(ref)
        if ref_file.exists():
            contents.append(Image.open(ref_file))
        else:
            print(f"  [warn] Reference image not found, skipping: {ref}")

    contents.append(full_prompt)

    response = client.models.generate_content(
        model=model,
        contents=contents,
        config=types.GenerateContentConfig(
            response_modalities=["IMAGE"],
            image_config=types.ImageConfig(
                aspect_ratio=aspect_ratio,
                image_size=image_size,
            ),
        ),
    )

    for part in response.parts:
        if part.inline_data is not None:
            img = Image.open(BytesIO(part.inline_data.data))
            out_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(out_path, format="PNG")
            return

    raise RuntimeError("Model response did not contain an image part.")


def main() -> None:
    load_dotenv()
    if not (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")):
        raise SystemExit(
            "Error: Set GEMINI_API_KEY in your environment or .env file.")

    parser = argparse.ArgumentParser(
        description="Batch generate character PNGs via Nano Banana.")
    parser.add_argument("--manifest", required=True,
                        help="Path to manifest.json")
    parser.add_argument("--out-dir", default="assets/characters",
                        help="Output directory for PNGs")
    parser.add_argument("--model", default=None,
                        help="Override manifest model ID")
    parser.add_argument("--delay", type=float, default=1.5,
                        help="Seconds to wait between API calls")
    parser.add_argument("--only", nargs="*", default=None,
                        help="Specific character IDs to regenerate")
    args = parser.parse_args()

    manifest_path = Path(args.manifest)
    out_dir = Path(args.out_dir)
    manifest = load_manifest(manifest_path)

    style_lock = manifest.get("style_lock", "").strip()
    default_model = args.model or manifest.get(
        "default_model", "gemini-3.1-flash-image-preview")
    default_ratio = manifest.get("aspect_ratio", "1:1")
    default_size = manifest.get("image_size", "2K")

    client = genai.Client(http_options=types.HttpOptions(api_version="v1beta"))
    only_set = set(args.only) if args.only else None

    for entry in manifest.get("characters", []):
        char_id = entry["id"]
        if only_set and char_id not in only_set:
            continue
        if not only_set and entry.get("status") == "completed":
            print(f"[skip] {char_id} (already completed)")
            continue

        model = args.model or entry.get("model", default_model)
        aspect_ratio = entry.get("aspect_ratio", default_ratio)
        image_size = entry.get("image_size", default_size)
        ref_images = entry.get("ref_images", [])
        out_path = out_dir / f"{char_id}.png"

        prompt_parts = [p for p in [style_lock, entry["prompt"].strip()] if p]
        full_prompt = ". ".join(prompt_parts)

        print(
            f"[gen]  {char_id} -> {out_path} ({model}, {image_size}, {aspect_ratio})")
        try:
            generate_single(
                client=client,
                model=model,
                full_prompt=full_prompt,
                ref_paths=ref_images,
                aspect_ratio=aspect_ratio,
                image_size=image_size,
                out_path=out_path,
            )
            entry["status"] = "completed"
            entry["output_path"] = str(out_path)
            entry.pop("error", None)
            print(f"[ok]   Saved {out_path}")
        except Exception as exc:
            entry["status"] = "failed"
            entry["error"] = str(exc)
            print(f"[err]  {char_id}: {exc}")

        # Persist progress after every image so runs are safely resumable
        save_manifest(manifest_path, manifest)
        time.sleep(args.delay)


if __name__ == "__main__":
    main()
