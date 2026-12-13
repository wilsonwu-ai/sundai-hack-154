; Look for any three 32-bit words where the two alternative expressions
; used in sha256.rs differ from FIPS 180-4 section 4.1.2.
(set-logic QF_BV)
(declare-const x (_ BitVec 32))
(declare-const y (_ BitVec 32))
(declare-const z (_ BitVec 32))
(define-fun ch () (_ BitVec 32) (bvxor (bvand x y) (bvand (bvnot x) z)))
(define-fun maj () (_ BitVec 32) (bvxor (bvand x y) (bvand x z) (bvand y z)))
(push)
(assert (distinct ch (bvxor z (bvand x (bvxor y z)))))
(check-sat)
(pop)
(assert (distinct maj (bvor (bvand x y) (bvand z (bvor x y)))))
(check-sat)
