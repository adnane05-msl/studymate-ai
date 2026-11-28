export const DEMO_COURSE_FILENAME = 'Discrete_Random_Variables_Course.txt';

export const DEMO_COURSE_TEXT = `Chapter 3: Discrete Random Variables (Probability & Statistics)

1. Definition of a Discrete Random Variable
A random variable X is a function that assigns a numerical value to each outcome in a sample space Omega.
A random variable X is called discrete if its set of possible values (the support S_X) is finite or countably infinite, such as {0, 1, 2, ...}.

2. Probability Mass Function (PMF)
The probability mass function p_X(x) gives the probability that X takes the exact value x:
p_X(x) = P(X = x).
Two fundamental axioms hold for any valid PMF:
- Non-negativity: p_X(x) >= 0 for all x.
- Normalization: sum over all x in S_X of p_X(x) = 1.

3. Cumulative Distribution Function (CDF)
The cumulative distribution function F_X(x) is defined for all real x as:
F_X(x) = P(X <= x) = sum over t <= x of p_X(t).
F_X is non-decreasing, right-continuous, with lim_{x -> -infinity} F_X(x) = 0 and lim_{x -> +infinity} F_X(x) = 1.

4. Expectation (Mean) and Variance
The expected value (mean) of a discrete random variable X is:
E[X] = sum over x in S_X of x * p_X(x).
Linearity of expectation: E[aX + b] = a * E[X] + b, and E[X + Y] = E[X] + E[Y] even if X and Y are dependent.

The variance measures dispersion around the mean:
Var(X) = E[(X - E[X])^2] = E[X^2] - (E[X])^2.
Standard deviation: sigma_X = sqrt(Var(X)).
Scaling property: Var(aX + b) = a^2 * Var(X).

5. Classic Discrete Distributions
- Bernoulli(p): X in {0, 1}, P(X=1) = p, E[X] = p, Var(X) = p(1 - p).
- Binomial(n, p): number of successes in n independent Bernoulli(p) trials.
  p_X(k) = C(n, k) * p^k * (1 - p)^(n - k) for k = 0, 1, ..., n.
  E[X] = n*p, Var(X) = n*p*(1 - p).
- Geometric(p): number of trials until the first success.
  p_X(k) = (1 - p)^(k - 1) * p for k >= 1.
  E[X] = 1 / p, Var(X) = (1 - p) / p^2.
- Poisson(lambda): models rare events over an interval.
  p_X(k) = (lambda^k * e^(-lambda)) / k! for k >= 0.
  E[X] = lambda, Var(X) = lambda.
`;
