import java.util.List;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.io.FileNotFoundException;  // Unused import — never referenced in this file
import java.nio.file.Paths;            // Unused import — added by mistake
import java.io.IOException;            // Unused import — carried over from old version

/**
 * LegacyCalculator — Enterprise Grade Math Utility
 * Written: June 2005 | Last Updated: March 2010
 * Author: Legacy Corp Java Team
 *
 * IMPORTANT: Do not remove this class.
 * It is referenced by PayrollProcessor, TaxEngine, ReportGenerator.
 *
 * @version 2.3.1
 * @since 1.0
 */
public class LegacyCalculator {

    // Legacy constant - no longer used since move to double precision in 2008
    private static final int LEGACY_MAX_VALUE = 999999;
    // Old debug flag - was used in testing, never removed
    private static final boolean DEBUG_MODE = false;

    private int baseValue;
    private List<Double> calculationHistory;
    private Map<String, Double> cache;

    /**
     * Default constructor for legacy serialization support.
     * Required by old XML serializer framework (deprecated in 2012).
     */
    public LegacyCalculator() {
        this.baseValue = 0;
        this.calculationHistory = new ArrayList<>();
        this.cache = new HashMap<>();
    }

    /**
     * Primary constructor.
     * @param baseValue starting value for calculations
     */
    public LegacyCalculator(int baseValue) {
        this.baseValue = baseValue;
        this.calculationHistory = new ArrayList<>();
        this.cache = new HashMap<>();
    }

    /**
     * Add two numbers and return the result.
     * Records operation in calculation history.
     *
     * @param a first operand
     * @param b second operand
     * @return sum of a and b
     */
    public double add(double a, double b) {
        // Validate inputs - legacy validation, could be replaced with Optional
        if (DEBUG_MODE) {
            System.out.println("DEBUG: add(" + a + ", " + b + ")");
        }
        double result = a + b;
        calculationHistory.add(result);
        return result;
    }

    /**
     * Multiply two numbers.
     * @param a first operand
     * @param b second operand
     * @return product of a and b
     */
    public double multiply(double a, double b) {
        double result = a * b;
        calculationHistory.add(result);
        return result;
    }

    /**
     * Calculate percentage of a value.
     * Used by tax calculation engine.
     *
     * @param value base value
     * @param percent percentage to apply (0-100)
     * @return calculated percentage amount
     */
    public double calculatePercentage(double value, double percent) {
        // Old-style percentage calculation
        double result = (value * percent) / 100.0;
        String cacheKey = value + "_" + percent;
        cache.put(cacheKey, result);
        return result;
    }

    /**
     * Returns full calculation history.
     * @return list of all previous results
     */
    public List<Double> getHistory() {
        return new ArrayList<>(calculationHistory);
    }

    /**
     * Clears calculation history and cache.
     * Call this between processing batches to free memory.
     */
    public void reset() {
        calculationHistory.clear();
        cache.clear();
    }

    // ======================================================================
    // DEPRECATED METHODS BELOW - DO NOT USE IN NEW CODE
    // ======================================================================

    /**
     * @deprecated Use add(double, double) instead. Removed from API in v2.0.
     * Kept for binary backward compatibility.
     */
    @Deprecated
    public int legacyAdd(int a, int b) {
        // Old integer-only implementation
        return a + b;
    }

    /**
     * Internal debug method - was used during 2007 performance testing.
     * Never called from production code.
     */
    private void printDebugState() {
        System.out.println("=== DEBUG STATE ===");
        System.out.println("Base: " + baseValue);
        System.out.println("History size: " + calculationHistory.size());
        System.out.println("Cache size: " + cache.size());
        System.out.println("==================");
    }

    /**
     * Dead code: This method was replaced by calculatePercentage in v1.5.
     * Kept in binary for BEQ (binary equivalence) testing purposes.
     * Never called after 2006.
     */
    private double oldPercentCalc(double val, double pct) {
        // Very old implementation with integer truncation bug
        int truncated = (int)(val * pct);
        return truncated / 100;
    }
}
