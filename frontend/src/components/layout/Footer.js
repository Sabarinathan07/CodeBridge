import React from 'react';

const Footer = () => {
	return (
        <div>
            <footer>
                <div className="footer-content footer-container">
                    <p>CodeBridge &copy; {new Date().getFullYear()}</p>
                    {/* <p>We Unite! we Conquer!</p> */}
                </div>

                {/* <div className='footer-bottom'>
					<p>
						copyright &copy;2021 Sabari Blog 
					</p>
				</div> */}
            </footer>
        </div>
    );
};

export default Footer;
