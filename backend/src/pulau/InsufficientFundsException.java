package pulau;

/** Thrown when the user tries to withdraw more from a savings goal than it holds. */
public class InsufficientFundsException extends PulauException {
    public InsufficientFundsException(String goalName, double saved, double requested) {
        super("Goal '" + goalName + "' only has RM" + String.format("%.2f", saved)
              + " saved, cannot withdraw RM" + String.format("%.2f", requested) + ".");
    }
    @Override public int httpStatus() { return 409; }
}
