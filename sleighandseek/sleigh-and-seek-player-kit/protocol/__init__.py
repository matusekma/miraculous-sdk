"""The bot protocol (SPEC.md) and the game loop that plays it."""
from .base import RandomPolicy
from .game_loop import Forfeit, play_game

__all__ = ["play_game", "Forfeit", "RandomPolicy"]
