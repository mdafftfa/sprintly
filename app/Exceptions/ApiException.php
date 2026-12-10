<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Error API dengan format respons `{ error, details }` seperti backend lama.
 */
class ApiException extends HttpException
{
    /**
     * @param  array<int, array{field: string, message: string}>|null  $details
     * @param  array<string, string>  $headers
     */
    public function __construct(
        int $statusCode,
        string $message,
        public readonly ?array $details = null,
        array $headers = [],
    ) {
        parent::__construct($statusCode, $message, null, $headers);
    }
}
