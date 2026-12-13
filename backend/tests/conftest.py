import os
import sys
from pathlib import Path

# Tests run offline and deterministic: no Gemini key, no ViT download.
# (python-dotenv never overrides variables that are already set.)
os.environ["GOOGLE_API_KEY"] = ""
os.environ["ENABLE_VIT"] = "false"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
