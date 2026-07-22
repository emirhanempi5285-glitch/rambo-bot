def execute_wagering_round(stake_s: float, strategy_type: str):
    """Handles all wagering logic including DDv2 and Special Moves."""

    if strategy_type == "DOUBLE_DOWN":
        # 1. Calculate effective stake based on safety cap
        max_exposed = GLOBAL_CONFIG['M_ES']
        effective_stake = min(2 * stake_s, max_exposed)
        return _run_double_down_v2(stake_s, effective_stake)

    elif strategy_type == "SPECIAL_MOVE":
        if SPECIAL_MOVE_SELECTED == 'CONTINGENCY':
            return _execute_m1_contingency(stake_s)
        elif SPECIAL_MOVE_SELECTED == 'SYNERGY':
            participants = get_eligible_synergy_pool()
            return _execute_m2_synergy(stake_s, participants)
        # ... (other moves)

    else:
        return None # Standard play path

def _run_double_down_v2(original_stake: float, effective_stake: float):
    """Executes the refined double-down logic."""
    global pool_data
    
    if outcome == WINNING:
        # Use Weighted Average Formula for robust gain calculation
        win_gain = original_stake + calculate_weighted_average(pool_data['winners'])
        return {"status": "WIN", "payout": win_gain}
    else: # LOSS
        # Loss is capped at the effective stake risk.
        loss_amount = effective_stake
        return {"status": "LOSS", "penalty": loss_amount}
