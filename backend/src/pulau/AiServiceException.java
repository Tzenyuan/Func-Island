package pulau;

/** Thrown when the ILMU AI API is unreachable, the key is missing, or the reply cannot be understood. */
public class AiServiceException extends PulauException {
    public AiServiceException(String message) { super(message); }
    public AiServiceException(String message, Throwable cause) { super(message, cause); }
    @Override public int httpStatus() { return 502; }
}
