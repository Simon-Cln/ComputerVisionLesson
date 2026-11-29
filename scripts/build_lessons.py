#!/usr/bin/env python3
"""Assemble les leçons rédigées à la main.

Source de vérité : `content/lessons/src/<id>.md` (corps rédigé + petite tête YAML `sources:` / `minutes:`).
Ce script ajoute le frontmatter tiré de `content/curriculum.yaml` et résout les clés de sources
via le registre ci-dessous, puis écrit `content/lessons/<id>.md` (lu par le serveur).

    python scripts/build_lessons.py            # assemble tout
    python scripts/build_lessons.py --verify   # vérifie aussi chaque identifiant arXiv (réseau)

Aucune génération automatique de texte : si un corps manque, la leçon n'est pas produite.
"""
from __future__ import annotations

import re
import sys
import time
import urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "content" / "lessons" / "src"
OUT = ROOT / "content" / "lessons"
VERIFIED_ON = "2026-10-11"

# clé -> (titre affiché, url, année). Les entrées arXiv sont vérifiées par --verify (titre attendu = début du titre affiché).
REG: dict[str, tuple[str, str, str]] = {
    # livres et cours
    "goodfellow": ("Deep Learning — Goodfellow, Bengio, Courville", "https://www.deeplearningbook.org/", "2016"),
    "d2l": ("Dive into Deep Learning — Zhang, Lipton, Li, Smola", "https://d2l.ai/", "édition en ligne"),
    "cs231n": ("CS231n — Deep Learning for Computer Vision (Stanford)", "https://cs231n.github.io/", "notes de cours"),
    "szeliski": ("Computer Vision: Algorithms and Applications — Szeliski", "https://szeliski.org/Book/", "2e éd., 2022"),
    "hz": ("Multiple View Geometry in Computer Vision — Hartley, Zisserman", "https://www.robots.ox.ac.uk/~vgg/hzbook/", "2e éd., 2004"),
    "sutton": ("Reinforcement Learning: An Introduction — Sutton, Barto", "http://incompleteideas.net/book/the-book-2nd.html", "2e éd., 2018"),
    "lattimore": ("Bandit Algorithms — Lattimore, Szepesvári", "https://tor-lattimore.com/downloads/book/book.pdf", "2020"),
    "modernrobotics": ("Modern Robotics — Lynch, Park", "https://hades.mech.northwestern.edu/index.php/Modern_Robotics", "2017"),
    "mml": ("Mathematics for Machine Learning — Deisenroth, Faisal, Ong", "https://mml-book.github.io/", "2020"),
    "spinningup": ("Spinning Up in Deep RL — OpenAI", "https://spinningup.openai.com/", "documentation"),
    "karpathy-recipe": ("A Recipe for Training Neural Networks — Karpathy", "https://karpathy.github.io/2019/04/25/recipe/", "2019"),
    "pytorch-autograd": ("PyTorch — Autograd mechanics", "https://docs.pytorch.org/docs/stable/notes/autograd.html", "documentation"),
    "pytorch-compile": ("PyTorch — torch.compiler", "https://docs.pytorch.org/docs/stable/torch.compiler.html", "documentation"),
    "pytorch-mps": ("PyTorch — MPS backend", "https://docs.pytorch.org/docs/stable/notes/mps.html", "documentation"),
    "pytorch-data": ("PyTorch — torch.utils.data", "https://docs.pytorch.org/docs/stable/data.html", "documentation"),
    "pytorch-broadcast": ("PyTorch — Broadcasting semantics", "https://docs.pytorch.org/docs/stable/notes/broadcasting.html", "documentation"),
    "mujoco": ("MuJoCo — documentation", "https://mujoco.readthedocs.io/", "documentation"),
    "genie3": ("Genie 3: A new frontier for world models — Google DeepMind", "https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/", "2025-08-05"),
    "gemini-robotics-2": ("Gemini Robotics 2 brings whole body intelligence to robots — Google DeepMind", "https://deepmind.google/blog/gemini-robotics-2-brings-whole-body-intelligence-to-robots/", "2026-07-30"),
    "mnist": ("The MNIST database — LeCun, Cortes, Burges", "https://yann.lecun.com/exdb/mnist/", "1998"),
    "lowe-sift": ("Distinctive Image Features from Scale-Invariant Keypoints — Lowe", "https://www.cs.ubc.ca/~lowe/papers/ijcv04.pdf", "2004"),
    "dropout": ("Dropout: A Simple Way to Prevent Neural Networks from Overfitting", "https://jmlr.org/papers/v15/srivastava14a.html", "2014"),
    # arXiv
    "adam": ("Adam: A Method for Stochastic Optimization", "https://arxiv.org/abs/1412.6980", "2014"),
    "adamw": ("Decoupled Weight Decay Regularization", "https://arxiv.org/abs/1711.05101", "2017"),
    "sgdr": ("SGDR: Stochastic Gradient Descent with Warm Restarts", "https://arxiv.org/abs/1608.03983", "2016"),
    "he-init": ("Delving Deep into Rectifiers", "https://arxiv.org/abs/1502.01852", "2015"),
    "batchnorm": ("Batch Normalization: Accelerating Deep Network Training", "https://arxiv.org/abs/1502.03167", "2015"),
    "layernorm": ("Layer Normalization", "https://arxiv.org/abs/1607.06450", "2016"),
    "rmsnorm": ("Root Mean Square Layer Normalization", "https://arxiv.org/abs/1910.07467", "2019"),
    "gelu": ("Gaussian Error Linear Units (GELUs)", "https://arxiv.org/abs/1606.08415", "2016"),
    "calibration": ("On Calibration of Modern Neural Networks", "https://arxiv.org/abs/1706.04599", "2017"),
    "leakage": ("Leakage and the Reproducibility Crisis in ML-based Science", "https://arxiv.org/abs/2207.07048", "2022"),
    "mixed-precision": ("Mixed Precision Training", "https://arxiv.org/abs/1710.03740", "2017"),
    "checkpointing": ("Training Deep Nets with Sublinear Memory Cost", "https://arxiv.org/abs/1604.06174", "2016"),
    "conv-arith": ("A guide to convolution arithmetic for deep learning", "https://arxiv.org/abs/1603.07285", "2016"),
    "erf": ("Understanding the Effective Receptive Field in Deep Convolutional Neural Networks", "https://arxiv.org/abs/1701.04128", "2017"),
    "vgg": ("Very Deep Convolutional Networks for Large-Scale Image Recognition", "https://arxiv.org/abs/1409.1556", "2014"),
    "resnet": ("Deep Residual Learning for Image Recognition", "https://arxiv.org/abs/1512.03385", "2015"),
    "convnext": ("A ConvNet for the 2020s", "https://arxiv.org/abs/2201.03545", "2022"),
    "randaugment": ("RandAugment: Practical automated data augmentation", "https://arxiv.org/abs/1909.13719", "2019"),
    "yosinski": ("How transferable are features in deep neural networks?", "https://arxiv.org/abs/1411.1792", "2014"),
    "domain-rand": ("Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World", "https://arxiv.org/abs/1703.06907", "2017"),
    "tremblay": ("Training Deep Networks with Synthetic Data: Bridging the Reality Gap by Domain Randomization", "https://arxiv.org/abs/1804.06516", "2018"),
    "coco": ("Microsoft COCO: Common Objects in Context", "https://arxiv.org/abs/1405.0312", "2014"),
    "faster-rcnn": ("Faster R-CNN: Towards Real-Time Object Detection", "https://arxiv.org/abs/1506.01497", "2015"),
    "yolo": ("You Only Look Once: Unified, Real-Time Object Detection", "https://arxiv.org/abs/1506.02640", "2015"),
    "fcos": ("FCOS: Fully Convolutional One-Stage Object Detection", "https://arxiv.org/abs/1904.01355", "2019"),
    "detr": ("End-to-End Object Detection with Transformers", "https://arxiv.org/abs/2005.12872", "2020"),
    "unet": ("U-Net: Convolutional Networks for Biomedical Image Segmentation", "https://arxiv.org/abs/1505.04597", "2015"),
    "panoptic": ("Panoptic Segmentation", "https://arxiv.org/abs/1801.00868", "2018"),
    "mask2former": ("Masked-attention Mask Transformer for Universal Image Segmentation", "https://arxiv.org/abs/2112.01527", "2021"),
    "sam": ("Segment Anything", "https://arxiv.org/abs/2304.02643", "2023"),
    "sam2": ("SAM 2: Segment Anything in Images and Videos", "https://arxiv.org/abs/2408.00714", "2024"),
    "sam3": ("SAM 3: Segment Anything with Concepts", "https://arxiv.org/abs/2511.16719", "2025"),
    "midas": ("Towards Robust Monocular Depth Estimation", "https://arxiv.org/abs/1907.01341", "2019"),
    "depth-anything": ("Depth Anything: Unleashing the Power of Large-Scale Unlabeled Data", "https://arxiv.org/abs/2401.10891", "2024"),
    "raft": ("RAFT: Recurrent All-Pairs Field Transforms for Optical Flow", "https://arxiv.org/abs/2003.12039", "2020"),
    "sort": ("Simple Online and Realtime Tracking", "https://arxiv.org/abs/1602.00763", "2016"),
    "bytetrack": ("ByteTrack: Multi-Object Tracking by Associating Every Detection Box", "https://arxiv.org/abs/2110.06864", "2021"),
    "cotracker": ("CoTracker: It is Better to Track Together", "https://arxiv.org/abs/2307.07635", "2023"),
    "nerf": ("NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis", "https://arxiv.org/abs/2003.08934", "2020"),
    "3dgs": ("3D Gaussian Splatting for Real-Time Radiance Field Rendering", "https://arxiv.org/abs/2308.04079", "2023"),
    "facenet": ("FaceNet: A Unified Embedding for Face Recognition and Clustering", "https://arxiv.org/abs/1503.03832", "2015"),
    "cpc": ("Representation Learning with Contrastive Predictive Coding", "https://arxiv.org/abs/1807.03748", "2018"),
    "faiss": ("Billion-scale similarity search with GPUs", "https://arxiv.org/abs/1702.08734", "2017"),
    "hnsw": ("Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs", "https://arxiv.org/abs/1603.09320", "2016"),
    "simclr": ("A Simple Framework for Contrastive Learning of Visual Representations", "https://arxiv.org/abs/2002.05709", "2020"),
    "dino": ("Emerging Properties in Self-Supervised Vision Transformers", "https://arxiv.org/abs/2104.14294", "2021"),
    "dinov2": ("DINOv2: Learning Robust Visual Features without Supervision", "https://arxiv.org/abs/2304.07193", "2023"),
    "dinov3": ("DINOv3", "https://arxiv.org/abs/2508.10104", "2025"),
    "registers": ("Vision Transformers Need Registers", "https://arxiv.org/abs/2309.16588", "2023"),
    "mae": ("Masked Autoencoders Are Scalable Vision Learners", "https://arxiv.org/abs/2111.06377", "2021"),
    "transformer": ("Attention Is All You Need", "https://arxiv.org/abs/1706.03762", "2017"),
    "rope": ("RoFormer: Enhanced Transformer with Rotary Position Embedding", "https://arxiv.org/abs/2104.09864", "2021"),
    "flashattention": ("FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness", "https://arxiv.org/abs/2205.14135", "2022"),
    "vit": ("An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale", "https://arxiv.org/abs/2010.11929", "2020"),
    "kaplan": ("Scaling Laws for Neural Language Models", "https://arxiv.org/abs/2001.08361", "2020"),
    "chinchilla": ("Training Compute-Optimal Large Language Models", "https://arxiv.org/abs/2203.15556", "2022"),
    "vae": ("Auto-Encoding Variational Bayes", "https://arxiv.org/abs/1312.6114", "2013"),
    "gan": ("Generative Adversarial Networks", "https://arxiv.org/abs/1406.2661", "2014"),
    "ddpm": ("Denoising Diffusion Probabilistic Models", "https://arxiv.org/abs/2006.11239", "2020"),
    "ddim": ("Denoising Diffusion Implicit Models", "https://arxiv.org/abs/2010.02502", "2020"),
    "flow-matching": ("Flow Matching for Generative Modeling", "https://arxiv.org/abs/2210.02747", "2022"),
    "rectified-flow": ("Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow", "https://arxiv.org/abs/2209.03003", "2022"),
    "ldm": ("High-Resolution Image Synthesis with Latent Diffusion Models", "https://arxiv.org/abs/2112.10752", "2021"),
    "cfg": ("Classifier-Free Diffusion Guidance", "https://arxiv.org/abs/2207.12598", "2022"),
    "dit": ("Scalable Diffusion Models with Transformers", "https://arxiv.org/abs/2212.09748", "2022"),
    "video-diffusion": ("Video Diffusion Models", "https://arxiv.org/abs/2204.03458", "2022"),
    "bpe": ("Neural Machine Translation of Rare Words with Subword Units", "https://arxiv.org/abs/1508.07909", "2015"),
    "clip": ("Learning Transferable Visual Models From Natural Language Supervision", "https://arxiv.org/abs/2103.00020", "2021"),
    "siglip": ("Sigmoid Loss for Language Image Pre-Training", "https://arxiv.org/abs/2303.15343", "2023"),
    "llava": ("Visual Instruction Tuning", "https://arxiv.org/abs/2304.08485", "2023"),
    "flamingo": ("Flamingo: a Visual Language Model for Few-Shot Learning", "https://arxiv.org/abs/2204.14198", "2022"),
    "owlvit": ("Simple Open-Vocabulary Object Detection with Vision Transformers", "https://arxiv.org/abs/2205.06230", "2022"),
    "grounding-dino": ("Grounding DINO: Marrying DINO with Grounded Pre-Training for Open-Set Object Detection", "https://arxiv.org/abs/2303.05499", "2023"),
    "mmmu": ("MMMU: A Massive Multi-discipline Multimodal Understanding and Reasoning Benchmark", "https://arxiv.org/abs/2311.16502", "2023"),
    "dqn": ("Playing Atari with Deep Reinforcement Learning", "https://arxiv.org/abs/1312.5602", "2013"),
    "ppo": ("Proximal Policy Optimization Algorithms", "https://arxiv.org/abs/1707.06347", "2017"),
    "gae": ("High-Dimensional Continuous Control Using Generalized Advantage Estimation", "https://arxiv.org/abs/1506.02438", "2015"),
    "dagger": ("A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning", "https://arxiv.org/abs/1011.0686", "2010"),
    "offline-rl": ("Offline Reinforcement Learning: Tutorial, Review, and Perspectives on Open Problems", "https://arxiv.org/abs/2005.01643", "2020"),
    "cql": ("Conservative Q-Learning for Offline Reinforcement Learning", "https://arxiv.org/abs/2006.04779", "2020"),
    "world-models": ("World Models", "https://arxiv.org/abs/1803.10122", "2018"),
    "pets": ("Deep Reinforcement Learning in a Handful of Trials using Probabilistic Dynamics Models", "https://arxiv.org/abs/1805.12114", "2018"),
    "tdmpc2": ("TD-MPC2: Scalable, Robust World Models for Continuous Control", "https://arxiv.org/abs/2310.16828", "2023"),
    "dreamerv3": ("Mastering Diverse Domains through World Models", "https://arxiv.org/abs/2301.04104", "2023"),
    "ijepa": ("Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture", "https://arxiv.org/abs/2301.08243", "2023"),
    "vjepa2": ("V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning", "https://arxiv.org/abs/2506.09985", "2025"),
    "genie": ("Genie: Generative Interactive Environments", "https://arxiv.org/abs/2402.15391", "2024"),
    "dynamics-rand": ("Sim-to-Real Transfer of Robotic Control with Dynamics Randomization", "https://arxiv.org/abs/1710.06537", "2017"),
    "diffusion-policy": ("Diffusion Policy: Visuomotor Policy Learning via Action Diffusion", "https://arxiv.org/abs/2303.04137", "2023"),
    "act": ("Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware", "https://arxiv.org/abs/2304.13705", "2023"),
    "rt2": ("RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control", "https://arxiv.org/abs/2307.15818", "2023"),
    "openvla": ("OpenVLA: An Open-Source Vision-Language-Action Model", "https://arxiv.org/abs/2406.09246", "2024"),
    "pi05": ("π0.5: a Vision-Language-Action Model with Open-World Generalization", "https://arxiv.org/abs/2504.16054", "2025"),
    "pi0": ("π0: A Vision-Language-Action Flow Model for General Robot Control", "https://arxiv.org/abs/2410.24164", "2024"),
}


def split_front(text: str) -> tuple[dict, str]:
    if text.startswith("---\n"):
        _, fm, body = text.split("---\n", 2)
        return yaml.safe_load(fm) or {}, body.lstrip("\n")
    return {}, text


def norm(s: str) -> str:
    s = re.sub(r"[$_{}\\]", "", s.lower().replace("π", "pi"))     # ignore la mise en forme LaTeX des titres arXiv
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def verify_arxiv() -> int:
    """Une seule requête groupée à l'API arXiv (elle limite le débit), puis comparaison des titres."""
    want = {}
    for key, (title, url, _) in REG.items():
        m = re.search(r"arxiv\.org/abs/([\d.]+)", url)
        if m:
            want[m.group(1)] = (key, title)
    ids = ",".join(want)
    req = f"https://export.arxiv.org/api/query?id_list={ids}&max_results={len(want)}"
    for attempt in range(4):
        try:
            raw = urllib.request.urlopen(req, timeout=60).read().decode()
            break
        except Exception:
            time.sleep(5 * (attempt + 1))
    else:
        print("API arXiv injoignable", file=sys.stderr)
        return 1
    got = {}
    for entry in re.findall(r"<entry>(.*?)</entry>", raw, re.S):
        aid = re.search(r"<id>http://arxiv.org/abs/([\d.]+)", entry).group(1)
        got[aid] = " ".join(re.search(r"<title>(.*?)</title>", entry, re.S).group(1).split())
    bad = 0
    for aid, (key, title) in want.items():
        t = got.get(aid, "")
        ok = bool(t) and (norm(t).startswith(norm(title)[:40]) or norm(title).startswith(norm(t)[:40]))
        if not ok:
            print(f"BAD {key:18} {aid}  attendu « {title} » / arXiv « {t} »")
        bad += not ok
    print(f"{len(want) - bad}/{len(want)} références arXiv vérifiées.")
    return bad


def main() -> int:
    if "--verify" in sys.argv and verify_arxiv():
        print("Des identifiants arXiv ne correspondent pas : corriger le registre.", file=sys.stderr)
        return 1
    cur = yaml.safe_load((ROOT / "content" / "curriculum.yaml").read_text())
    ids = {spec["id"] for t in cur["tracks"] for ch in t["chapters"] for spec in ch["lessons"]}
    written, missing = 0, []
    for track in cur["tracks"]:
        for ch in track["chapters"]:
            for spec in ch["lessons"]:
                if spec.get("module"):
                    continue
                src = SRC / f"{spec['id']}.md"
                if not src.exists():
                    missing.append(spec["id"])
                    continue
                head, body = split_front(src.read_text(encoding="utf-8"))
                unknown = [k for k in head.get("sources", []) if k not in REG]
                if unknown:
                    raise SystemExit(f"{spec['id']} : sources inconnues {unknown}")
                fm = {
                    "id": spec["id"],
                    "title": spec["title"],
                    "question": spec["title"],
                    "deck": spec["learn"],
                    "track": track["id"],
                    "chapter": ch["title"],
                    "minutes": head.get("minutes", spec.get("minutes", 12)),
                    "level": head.get("level", "progressif"),
                    "updated": VERIFIED_ON,
                    "sources": [{"title": REG[k][0], "url": REG[k][1], "date": REG[k][2]} for k in head.get("sources", [])],
                }
                # liens entre leçons et médias : chaque référence doit exister, sinon la leçon n'est pas produite
                bad = [p["id"] for p in head.get("prereqs", []) if p["id"] not in ids or p["id"] == spec["id"]]
                if bad:
                    raise SystemExit(f"{spec['id']} : prérequis inconnus {bad}")
                for key, folder, ext in (("diagram", "diagrams", "excalidraw"), ("video", "videos", "yaml")):
                    if head.get(key) and not (ROOT / "content" / folder / f"{head[key]}.{ext}").exists():
                        raise SystemExit(f"{spec['id']} : {key} introuvable content/{folder}/{head[key]}.{ext}")
                fm.update({k: head[k] for k in ("prereqs", "diagram", "video", "next_hook") if head.get(k)})
                (OUT / f"{spec['id']}.md").write_text(
                    "---\n" + yaml.safe_dump(fm, allow_unicode=True, sort_keys=False) + "---\n\n" + body, encoding="utf-8"
                )
                written += 1
    print(f"{written} leçons assemblées.")
    if missing:
        print(f"{len(missing)} corps manquants (leçons non produites) : {' '.join(missing)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
