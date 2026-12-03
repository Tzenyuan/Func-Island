package pulau;

/** Base checked exception for every invalid situation in Func Island. Carries an HTTP status for the REST layer. */
public abstract class PulauException extends Exception {
    public PulauException(String message) { super(message); }
    public PulauException(String message, Throwable cause) { super(message, cause); }
    /** Each subclass decides which HTTP status it maps to (polymorphism). */
    public abstract int httpStatus();
}
