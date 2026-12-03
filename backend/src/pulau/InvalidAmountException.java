package pulau;

/** Thrown when an amount of money is zero, negative, not a number or unrealistically large. */
public class InvalidAmountException extends InvalidInputException {
    public InvalidAmountException(double amount) {
        super("Invalid amount: RM" + amount + ". Amount must be more than RM0 and below RM1,000,000.");
    }
}
