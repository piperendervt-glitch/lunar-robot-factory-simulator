"""Verify the full survey trial with 3D selection and service operations."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name('mapping-ui100.py')))['run'](play=True)
