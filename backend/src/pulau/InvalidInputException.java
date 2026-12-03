package pulau;

/** Thrown when the user sends missing or malformed data. */
public class InvalidInputException extends PulauException {
    public InvalidInputException(String message) { super(message); }
    @Override public int httpStatus() { return 400; }
}
